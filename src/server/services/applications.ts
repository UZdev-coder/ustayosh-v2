import type { ApplicationDTO, OrderDTO } from "@/lib/dto";
import {
  applyInputSchema,
  type ApplyInput,
  type OrderStatus,
} from "@/lib/types";
import {
  DEFAULT_COMMISSION_BPS,
  calculateCommission,
  calculatePerformerPayout,
} from "@/lib/money";
import { AppError } from "../errors";
import { getStore, type MemoryStore } from "../store";
import { toApplicationDTO, toOrderDTO } from "./serialize";

export function applyToListing(
  applicantId: string,
  listingId: string,
  input: ApplyInput,
  store: MemoryStore = getStore(),
): ApplicationDTO {
  const applicant = store.findUserById(applicantId);
  if (!applicant) throw new AppError("UNAUTHORIZED", "Avval tizimga kiring");

  const listing = store.getListing(listingId);
  if (!listing) throw new AppError("NOT_FOUND", "E'lon topilmadi");

  // Guardrail: the owner of a listing can never apply to it.
  if (listing.authorId === applicantId) {
    throw new AppError("FORBIDDEN", "O'z e'loningizga ariza topshira olmaysiz");
  }
  if (listing.status !== "OPEN" || listing.hiddenByAdmin) {
    throw new AppError("CONFLICT", "Bu e'lon uchun arizalar qabul qilinmaydi");
  }
  if (store.findApplication(listingId, applicantId)) {
    throw new AppError("CONFLICT", "Siz bu e'lorga allaqachon ariza topshirgansiz");
  }

  const data = applyInputSchema.parse(input);
  const proposedPriceTiyin =
    listing.type === "ISH_BOR" && data.proposedPriceTiyin != null
      ? data.proposedPriceTiyin
      : null;

  const application = store.createApplication({
    listingId,
    applicantId,
    message: data.message,
    proposedPriceTiyin,
    status: "PENDING",
  });

  return toApplicationDTO(store, application);
}

export function withdrawApplication(
  actorId: string,
  applicationId: string,
  store: MemoryStore = getStore(),
): ApplicationDTO {
  const application = store.getApplication(applicationId);
  if (!application) throw new AppError("NOT_FOUND", "Ariza topilmadi");
  if (application.applicantId !== actorId) {
    throw new AppError("FORBIDDEN", "Faqat o'z arizangizni qaytarib olishingiz mumkin");
  }
  if (application.status !== "PENDING") {
    throw new AppError("CONFLICT", "Faqat kutilayotgan arizani qaytarib olish mumkin");
  }
  const updated = store.updateApplicationStatus(applicationId, "WITHDRAWN", "PENDING");
  if (!updated) throw new AppError("CONFLICT", "Ariza holati o'zgargan, sahifani yangilang");
  return toApplicationDTO(store, updated);
}

export function rejectApplication(
  actorId: string,
  applicationId: string,
  store: MemoryStore = getStore(),
): ApplicationDTO {
  const application = store.getApplication(applicationId);
  if (!application) throw new AppError("NOT_FOUND", "Ariza topilmadi");
  const listing = store.getListing(application.listingId);
  if (!listing) throw new AppError("NOT_FOUND", "E'lon topilmadi");
  if (listing.authorId !== actorId) {
    throw new AppError("FORBIDDEN", "Faqat e'lon egasi arizani rad etishi mumkin");
  }
  if (application.status !== "PENDING") {
    throw new AppError("CONFLICT", "Faqat kutilayotgan arizani rad etish mumkin");
  }
  const updated = store.updateApplicationStatus(applicationId, "REJECTED", "PENDING");
  if (!updated) throw new AppError("CONFLICT", "Ariza holati o'zgargan, sahifani yangilang");
  return toApplicationDTO(store, updated);
}

/**
 * Accept a pending application and create the order with escrow funded
 * atomically. Commission, split and payout are computed server-side;
 * nothing about money is trusted from the client.
 *
 * Idempotent: accepting an already-accepted application returns the
 * order created the first time.
 */
export function acceptApplication(
  actorId: string,
  applicationId: string,
  store: MemoryStore = getStore(),
): OrderDTO {
  const application = store.getApplication(applicationId);
  if (!application) throw new AppError("NOT_FOUND", "Ariza topilmadi");

  const listing = store.getListing(application.listingId);
  if (!listing) throw new AppError("NOT_FOUND", "E'lon topilmadi");

  if (listing.authorId !== actorId) {
    throw new AppError("FORBIDDEN", "Faqat e'lon egasi arizani qabul qilishi mumkin");
  }

  // Idempotency: one order per accepted application.
  const existing = store.listOrders().find((order) => order.applicationId === applicationId);
  if (existing) {
    return toOrderDTO(store, existing, actorId) as OrderDTO;
  }

  if (application.status !== "PENDING") {
    throw new AppError("CONFLICT", "Bu ariza allaqachon ko'rib chiqilgan");
  }
  if (listing.status !== "OPEN") {
    throw new AppError("CONFLICT", "E'lon ochiq emas");
  }

  const commissionBps = DEFAULT_COMMISSION_BPS;
  const isJob = listing.type === "ISH_BOR";

  let amountTiyin = 0;
  if (isJob) {
    const candidate = application.proposedPriceTiyin ?? listing.priceTiyin;
    if (candidate == null || candidate < 1) {
      throw new AppError("BAD_REQUEST", "Buyurtma summasi aniqlanmagan");
    }
    amountTiyin = candidate;
  }

  const commissionTiyin = calculateCommission(amountTiyin, commissionBps);
  const performerPayoutTiyin = calculatePerformerPayout(amountTiyin, commissionBps);
  const initialStatus: OrderStatus = isJob ? "FUNDED" : "IN_PROGRESS";

  // ---- Atomic section (on Postgres this runs inside db.transaction) ----
  // Conditional claims (WHERE status = expected) make concurrent accepts safe:
  // only one caller can flip the application and listing.
  const claimedApplication = store.updateApplicationStatus(applicationId, "ACCEPTED", "PENDING");
  if (!claimedApplication) {
    throw new AppError("CONFLICT", "Ariza holati o'zgargan, sahifani yangilang");
  }
  const claimedListing = store.updateListing(listing.id, { status: "ASSIGNED" }, "OPEN");
  if (!claimedListing) {
    // Restore the application claim to keep state consistent.
    store.updateApplicationStatus(applicationId, "PENDING", "ACCEPTED");
    throw new AppError("CONFLICT", "E'lon holati o'zgargan, sahifani yangilang");
  }

  const order = store.createOrder({
    listingId: listing.id,
    clientId: listing.authorId,
    performerId: application.applicantId,
    applicationId: application.id,
    status: initialStatus,
    amountTiyin,
    commissionBps,
    commissionTiyin,
    performerPayoutTiyin,
  });

  store.createEscrowEvent({
    orderId: order.id,
    eventType: "ORDER_ACCEPTED",
    payload: JSON.stringify({ applicationId: application.id, performerId: application.applicantId }),
    idempotencyKey: `accept:${application.id}:accepted`,
  });

  if (isJob) {
    // Escrow hold: funds are held at the moment the order is created.
    store.createTransaction({
      orderId: order.id,
      userId: order.clientId,
      provider: "MOCK",
      kind: "ESCROW_HOLD",
      status: "COMPLETED",
      amountTiyin,
      externalId: `mock_hold_${order.id}`,
      idempotencyKey: `accept:${application.id}:hold`,
      meta: JSON.stringify({ commissionBps, listingId: listing.id }),
    });
    store.createEscrowEvent({
      orderId: order.id,
      eventType: "ORDER_FUNDED",
      payload: JSON.stringify({ amountTiyin, commissionTiyin, performerPayoutTiyin }),
      idempotencyKey: `accept:${application.id}:funded`,
    });
  } else {
    store.createEscrowEvent({
      orderId: order.id,
      eventType: "ORDER_STARTED",
      payload: JSON.stringify({ type: listing.type }),
      idempotencyKey: `accept:${application.id}:started`,
    });
  }

  // All other pending applications on this listing are rejected.
  for (const other of store.listApplicationsForListing(listing.id)) {
    if (other.id !== application.id && other.status === "PENDING") {
      store.updateApplicationStatus(other.id, "REJECTED", "PENDING");
    }
  }
  // ---- End atomic section ----

  return toOrderDTO(store, order, actorId) as OrderDTO;
}
