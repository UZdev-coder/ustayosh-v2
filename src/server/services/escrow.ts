/*
 * Escrow lifecycle service.
 *
 * State machine (money orders):
 *   FUNDED -> SUBMITTED (performer submits work)
 *   SUBMITTED -> COMPLETED (client confirms release -> ESCROW_RELEASE)
 *   FUNDED|IN_PROGRESS|SUBMITTED -> DISPUTED (either party)
 *   DISPUTED|FUNDED|IN_PROGRESS|SUBMITTED -> REFUNDED (client refund)
 *
 * ALMASHUV (skill swap) orders carry amountTiyin = 0: they start IN_PROGRESS
 * and follow the same SUBMITTED -> COMPLETED / DISPUTED path without money
 * movement (no transactions are written for zero-amount orders).
 *
 * Every transition:
 *  - checks the actor's role on the order (client vs performer),
 *  - uses conditional status updates (expected status) to prevent races,
 *  - records an escrow_event and (when money moves) a transaction with
 *    deterministic idempotency keys, so retries return the same result,
 *  - happens inside one atomic section (db.transaction on Postgres).
 */

import type { OrderDTO } from "@/lib/dto";
import {
  escrowActionInputSchema,
  type EscrowActionInput,
  type Order,
  type OrderStatus,
} from "@/lib/types";
import { AppError } from "../errors";
import { getStore, type MemoryStore } from "../store";
import { toOrderDTO } from "./serialize";

function assertParticipant(order: Order, actorId: string): void {
  if (order.clientId !== actorId && order.performerId !== actorId) {
    throw new AppError("FORBIDDEN", "Bu buyurtma sizga tegishli emas");
  }
}

/**
 * Idempotency guard: if an event with this key already exists for the same
 * order + transition, the action was already applied - return the order.
 * Reusing a key for a different order or transition is a conflict.
 */
function resolveIdempotentReplay(
  store: MemoryStore,
  orderId: string,
  eventKey: string,
  eventType: string,
): Order | null {
  const existing = store.findEscrowEventByIdempotencyKey(eventKey);
  if (!existing) return null;
  if (existing.orderId !== orderId || existing.eventType !== eventType) {
    throw new AppError("CONFLICT", "Idempotency key boshqa amalda ishlatilgan");
  }
  return store.getOrder(orderId);
}

function viewerOrderDTO(store: MemoryStore, order: Order, actorId: string): OrderDTO {
  // Admins can act on orders they do not participate in; fall back to the
  // client perspective for the returned DTO (admin UIs refetch their own view).
  const dto = toOrderDTO(store, order, actorId) ?? toOrderDTO(store, order, order.clientId);
  if (!dto) throw new AppError("FORBIDDEN", "Bu buyurtma sizga tegishli emas");
  return dto;
}

/** Performer marks work as submitted for client review. */
export function submitWork(
  actorId: string,
  input: EscrowActionInput,
  store: MemoryStore = getStore(),
): OrderDTO {
  const data = escrowActionInputSchema.parse(input);
  const order = store.getOrder(data.orderId);
  if (!order) throw new AppError("NOT_FOUND", "Buyurtma topilmadi");
  if (order.performerId !== actorId) {
    throw new AppError("FORBIDDEN", "Faqat bajaruvchi ishni topshirishi mumkin");
  }

  const eventKey = `${data.idempotencyKey}:submit:event`;
  const replay = resolveIdempotentReplay(store, order.id, eventKey, "WORK_SUBMITTED");
  if (replay) return viewerOrderDTO(store, replay, actorId);

  if (order.status !== "FUNDED" && order.status !== "IN_PROGRESS") {
    throw new AppError("CONFLICT", "Ishni hozirgi holatda topshirib bo'lmaydi");
  }

  const updated = store.updateOrder(order.id, { status: "SUBMITTED" }, ["FUNDED", "IN_PROGRESS"]);
  if (!updated) throw new AppError("CONFLICT", "Buyurtma holati o'zgargan, sahifani yangilang");

  store.createEscrowEvent({
    orderId: order.id,
    eventType: "WORK_SUBMITTED",
    payload: JSON.stringify({ note: data.note ?? "" }),
    idempotencyKey: eventKey,
  });

  return viewerOrderDTO(store, updated, actorId);
}

/**
 * Client confirms the work and releases escrow to the performer.
 * commissionTiyin stays with the platform; performerPayoutTiyin is released.
 */
export function confirmRelease(
  actorId: string,
  input: EscrowActionInput,
  store: MemoryStore = getStore(),
): OrderDTO {
  const data = escrowActionInputSchema.parse(input);
  const order = store.getOrder(data.orderId);
  if (!order) throw new AppError("NOT_FOUND", "Buyurtma topilmadi");
  const actor = store.findUserById(actorId);
  const isAdmin = actor?.role === "ADMIN";
  if (order.clientId !== actorId && !isAdmin) {
    throw new AppError("FORBIDDEN", "Faqat buyurtma egasi yoki administrator tasdiqlashi mumkin");
  }

  const eventKey = `${data.idempotencyKey}:release:event`;
  const replay = resolveIdempotentReplay(store, order.id, eventKey, "ORDER_COMPLETED");
  if (replay) return viewerOrderDTO(store, replay, actorId);

  if (order.status !== "SUBMITTED" && order.status !== "DISPUTED") {
    throw new AppError("CONFLICT", "Ish hali topshirilmagan yoki buyurtma yopilgan");
  }

  const updated = store.updateOrder(
    order.id,
    { status: "COMPLETED", completedAt: new Date() },
    ["SUBMITTED", "DISPUTED"],
  );
  if (!updated) throw new AppError("CONFLICT", "Buyurtma holati o'zgargan, sahifani yangilang");

  if (order.amountTiyin > 0) {
    store.createTransaction({
      orderId: order.id,
      userId: order.performerId,
      provider: "MOCK",
      kind: "ESCROW_RELEASE",
      status: "COMPLETED",
      amountTiyin: order.performerPayoutTiyin,
      externalId: `mock_release_${order.id}`,
      idempotencyKey: `${data.idempotencyKey}:release:txn`,
      meta: JSON.stringify({
        commissionBps: order.commissionBps,
        commissionTiyin: order.commissionTiyin,
      }),
    });
  }

  store.createEscrowEvent({
    orderId: order.id,
    eventType: "ORDER_COMPLETED",
    payload: JSON.stringify({
      payoutTiyin: order.performerPayoutTiyin,
      commissionTiyin: order.commissionTiyin,
      releasedBy: actorId,
      byAdmin: Boolean(isAdmin && actorId !== order.clientId),
      note: data.note ?? "",
    }),
    idempotencyKey: eventKey,
  });

  // Listing moves ASSIGNED -> COMPLETED. If it already moved (e.g. an admin
  // action), we do not fail the release.
  store.updateListing(order.listingId, { status: "COMPLETED" }, "ASSIGNED");

  return viewerOrderDTO(store, updated, actorId);
}

/** Either party can open a dispute on an active order. */
export function openDispute(
  actorId: string,
  input: EscrowActionInput,
  store: MemoryStore = getStore(),
): OrderDTO {
  const data = escrowActionInputSchema.parse(input);
  const order = store.getOrder(data.orderId);
  if (!order) throw new AppError("NOT_FOUND", "Buyurtma topilmadi");
  assertParticipant(order, actorId);

  const eventKey = `${data.idempotencyKey}:dispute:event`;
  const replay = resolveIdempotentReplay(store, order.id, eventKey, "DISPUTE_OPENED");
  if (replay) return viewerOrderDTO(store, replay, actorId);

  const allowed: OrderStatus[] =
    order.clientId === actorId ? ["FUNDED", "IN_PROGRESS", "SUBMITTED"] : ["IN_PROGRESS", "SUBMITTED"];
  if (!allowed.includes(order.status)) {
    throw new AppError("CONFLICT", "Bu buyurtma uchun nizo ochib bo'lmaydi");
  }

  const updated = store.updateOrder(order.id, { status: "DISPUTED" }, allowed);
  if (!updated) throw new AppError("CONFLICT", "Buyurtma holati o'zgargan, sahifani yangilang");

  store.createEscrowEvent({
    orderId: order.id,
    eventType: "DISPUTE_OPENED",
    payload: JSON.stringify({ openedBy: actorId, note: data.note ?? "" }),
    idempotencyKey: eventKey,
  });

  return viewerOrderDTO(store, updated, actorId);
}

/**
 * Refund path: the client (or an admin) refunds the escrowed amount.
 * Allowed from FUNDED / IN_PROGRESS / SUBMITTED / DISPUTED.
 */
export function refundOrder(
  actorId: string,
  input: EscrowActionInput,
  store: MemoryStore = getStore(),
): OrderDTO {
  const data = escrowActionInputSchema.parse(input);
  const order = store.getOrder(data.orderId);
  if (!order) throw new AppError("NOT_FOUND", "Buyurtma topilmadi");
  const actor = store.findUserById(actorId);
  if (order.clientId !== actorId && actor?.role !== "ADMIN") {
    throw new AppError("FORBIDDEN", "Faqat buyurtma egasi pulni qaytarib olishi mumkin");
  }

  const eventKey = `${data.idempotencyKey}:refund:event`;
  const replay = resolveIdempotentReplay(store, order.id, eventKey, "ORDER_REFUNDED");
  if (replay) return viewerOrderDTO(store, replay, actorId);

  const allowed: OrderStatus[] = ["FUNDED", "IN_PROGRESS", "SUBMITTED", "DISPUTED"];
  if (!allowed.includes(order.status)) {
    throw new AppError("CONFLICT", "Bu buyurtmani hozirgi holatda qaytarib bo'lmaydi");
  }

  const updated = store.updateOrder(order.id, { status: "REFUNDED" }, allowed);
  if (!updated) throw new AppError("CONFLICT", "Buyurtma holati o'zgargan, sahifani yangilang");

  if (order.amountTiyin > 0) {
    store.createTransaction({
      orderId: order.id,
      userId: order.clientId,
      provider: "MOCK",
      kind: "REFUND",
      status: "COMPLETED",
      amountTiyin: order.amountTiyin,
      externalId: `mock_refund_${order.id}`,
      idempotencyKey: `${data.idempotencyKey}:refund:txn`,
      meta: JSON.stringify({ reason: data.note ?? "client_refund" }),
    });
  }

  store.createEscrowEvent({
    orderId: order.id,
    eventType: "ORDER_REFUNDED",
    payload: JSON.stringify({ amountTiyin: order.amountTiyin, note: data.note ?? "" }),
    idempotencyKey: eventKey,
  });

  // Reopen the listing so someone else can take it.
  store.updateListing(order.listingId, { status: "OPEN" }, "ASSIGNED");

  return viewerOrderDTO(store, updated, actorId);
}

/** List every order the user participates in (as client or performer). */
export function listMyOrders(userId: string, store: MemoryStore = getStore()): OrderDTO[] {
  const seen = new Set<string>();
  const orders = [
    ...store.listOrders({ clientId: userId }),
    ...store.listOrders({ performerId: userId }),
  ].filter((order) => {
    if (seen.has(order.id)) return false;
    seen.add(order.id);
    return true;
  });

  return orders
    .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())
    .map((order) => toOrderDTO(store, order, userId))
    .filter((dto): dto is OrderDTO => dto !== null);
}

export function getOrderForViewer(
  userId: string,
  orderId: string,
  store: MemoryStore = getStore(),
): OrderDTO {
  const order = store.getOrder(orderId);
  if (!order) throw new AppError("NOT_FOUND", "Buyurtma topilmadi");
  return viewerOrderDTO(store, order, userId);
}
