/*
 * Admin service: role-gated moderation and marketplace operations.
 * Every mutation asserts the actor is an ADMIN and writes an audit log entry.
 */

import type {
  AdminAuditLogDTO,
  AdminListingDTO,
  AdminOrderDTO,
  AdminOverviewDTO,
  AdminStatsDTO,
  AdminUserDTO,
} from "@/lib/dto";
import { isProActive } from "@/lib/pro";
import {
  ADMIN_AUDIT_ACTIONS,
  userRoleSchema,
  type AdminAuditAction,
  type AdminAuditLog,
  type Listing,
  type Order,
  type User,
  type UserRole,
} from "@/lib/types";
import { AppError } from "../errors";
import { getStore, type MemoryStore } from "../store";
import { confirmRelease, refundOrder } from "./escrow";

const ACTIVE_ORDER_STATUSES = new Set(["CREATED", "FUNDED", "IN_PROGRESS", "SUBMITTED", "DISPUTED"]);
const ESCROW_ORDER_STATUSES = new Set(["FUNDED", "IN_PROGRESS", "SUBMITTED", "DISPUTED"]);
const RELEASABLE_ORDER_STATUSES = new Set(["SUBMITTED", "DISPUTED"]);
const REFUNDABLE_ORDER_STATUSES = new Set(["FUNDED", "IN_PROGRESS", "SUBMITTED", "DISPUTED"]);

function assertAdmin(actorId: string, store: MemoryStore): User {
  const actor = store.findUserById(actorId);
  if (!actor) throw new AppError("UNAUTHORIZED", "Avval tizimga kiring");
  if (actor.role !== "ADMIN") throw new AppError("FORBIDDEN", "Faqat administrator uchun");
  return actor;
}

function toAdminUserDTO(user: User): AdminUserDTO {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    image: user.image,
    role: user.role,
    proActive: isProActive(user),
    proExpiresAt: user.proExpiresAt ? user.proExpiresAt.toISOString() : null,
    region: user.region,
    ratingAvgX10: user.ratingAvgX10,
    ratingCount: user.ratingCount,
    createdAt: user.createdAt.toISOString(),
  };
}

function toAdminListingDTO(store: MemoryStore, listing: Listing): AdminListingDTO {
  const author = store.findUserById(listing.authorId);
  return {
    id: listing.id,
    title: listing.title,
    type: listing.type,
    status: listing.status,
    region: listing.region,
    priceTiyin: listing.priceTiyin,
    authorId: listing.authorId,
    authorName: author?.name ?? "Foydalanuvchi",
    hiddenByAdmin: listing.hiddenByAdmin,
    viewCount: listing.viewCount,
    applicationsCount: store.listApplicationsForListing(listing.id).length,
    createdAt: listing.createdAt.toISOString(),
  };
}

function orderSortRank(order: Order): number {
  if (order.status === "DISPUTED") return 0;
  if (order.status === "FUNDED" || order.status === "IN_PROGRESS" || order.status === "SUBMITTED")
    return 1;
  if (order.status === "CREATED") return 2;
  return 3;
}

function toAdminOrderDTO(store: MemoryStore, order: Order): AdminOrderDTO {
  const listing = store.getListing(order.listingId);
  const client = store.findUserById(order.clientId);
  const performer = store.findUserById(order.performerId);
  return {
    id: order.id,
    listingId: order.listingId,
    listingTitle: listing?.title ?? "E'lon o'chirilgan",
    listingType: listing?.type ?? "ISH_BOR",
    status: order.status,
    amountTiyin: order.amountTiyin,
    commissionTiyin: order.commissionTiyin,
    performerPayoutTiyin: order.performerPayoutTiyin,
    client: { id: order.clientId, name: client?.name ?? "Foydalanuvchi" },
    performer: { id: order.performerId, name: performer?.name ?? "Foydalanuvchi" },
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    canRelease: RELEASABLE_ORDER_STATUSES.has(order.status),
    canRefund: REFUNDABLE_ORDER_STATUSES.has(order.status),
  };
}

function parseTargetLabel(meta: string, fallback: string): string {
  try {
    const parsed = JSON.parse(meta) as { targetLabel?: unknown };
    if (typeof parsed.targetLabel === "string" && parsed.targetLabel.trim().length > 0) {
      return parsed.targetLabel;
    }
  } catch {
    // Ignore malformed metadata and fall back to the target id.
  }
  return fallback;
}

function toAuditDTO(store: MemoryStore, log: AdminAuditLog): AdminAuditLogDTO {
  const actor = store.findUserById(log.actorId);
  return {
    id: log.id,
    actorId: log.actorId,
    actorName: actor?.name ?? "Administrator",
    action: log.action,
    targetType: log.targetType,
    targetId: log.targetId,
    targetLabel: parseTargetLabel(log.meta, log.targetId),
    createdAt: log.createdAt.toISOString(),
  };
}

function writeAudit(
  store: MemoryStore,
  actorId: string,
  action: AdminAuditAction,
  targetType: AdminAuditLog["targetType"],
  targetId: string,
  targetLabel: string,
): void {
  store.createAuditLog({
    actorId,
    action,
    targetType,
    targetId,
    meta: JSON.stringify({ targetLabel }),
  });
}

export function getAdminOverview(
  actorId: string,
  store: MemoryStore = getStore(),
): AdminOverviewDTO {
  assertAdmin(actorId, store);

  const users = store.listUsers();
  const listings = store.listListings({ includeAllStatuses: true });
  const orders = store.listOrders();
  const transactions = store.listAllTransactions();

  const completedOrders = orders.filter((order) => order.status === "COMPLETED");
  const stats: AdminStatsDTO = {
    users: users.length,
    proUsers: users.filter((user) => isProActive(user)).length,
    listings: listings.length,
    openListings: listings.filter(
      (listing) => listing.status === "OPEN" && !listing.hiddenByAdmin,
    ).length,
    hiddenListings: listings.filter((listing) => listing.hiddenByAdmin).length,
    orders: orders.length,
    activeOrders: orders.filter((order) => ACTIVE_ORDER_STATUSES.has(order.status)).length,
    disputes: orders.filter((order) => order.status === "DISPUTED").length,
    escrowHeldTiyin: orders
      .filter((order) => ESCROW_ORDER_STATUSES.has(order.status))
      .reduce((sum, order) => sum + order.amountTiyin, 0),
    gmvTiyin: completedOrders.reduce((sum, order) => sum + order.amountTiyin, 0),
    commissionTiyin: completedOrders.reduce((sum, order) => sum + order.commissionTiyin, 0),
    proRevenueTiyin: transactions
      .filter((txn) => txn.kind === "PRO_SUBSCRIPTION" && txn.status === "COMPLETED")
      .reduce((sum, txn) => sum + txn.amountTiyin, 0),
  };

  const sortedOrders = orders
    .map((order, index) => ({ order, index }))
    .sort(
      (a, b) =>
        orderSortRank(a.order) - orderSortRank(b.order) ||
        b.order.createdAt.getTime() - a.order.createdAt.getTime() ||
        a.index - b.index,
    )
    .map(({ order }) => toAdminOrderDTO(store, order));

  return {
    stats,
    orders: sortedOrders,
    users: users.map(toAdminUserDTO),
    listings: listings.map((listing) => toAdminListingDTO(store, listing)),
    audit: store.listAuditLogs().map((log) => toAuditDTO(store, log)),
  };
}

export function adminSetUserRole(
  actorId: string,
  input: { userId: string; role: UserRole },
  store: MemoryStore = getStore(),
): AdminUserDTO {
  assertAdmin(actorId, store);
  const role = userRoleSchema.parse(input.role);
  const target = store.findUserById(input.userId);
  if (!target) throw new AppError("NOT_FOUND", "Foydalanuvchi topilmadi");

  if (actorId === target.id && role !== "ADMIN") {
    throw new AppError("CONFLICT", "O'z administrator rolini olib tashlay olmaysiz");
  }
  if (target.role === role) return toAdminUserDTO(target);

  const updated = store.updateUser(target.id, { role });
  if (!updated) throw new AppError("NOT_FOUND", "Foydalanuvchi topilmadi");
  writeAudit(
    store,
    actorId,
    ADMIN_AUDIT_ACTIONS.USER_ROLE_SET,
    "USER",
    updated.id,
    `${updated.name} (${updated.email})`,
  );
  return toAdminUserDTO(updated);
}

export function adminSetUserPro(
  actorId: string,
  input: { userId: string; active: boolean },
  store: MemoryStore = getStore(),
): AdminUserDTO {
  assertAdmin(actorId, store);
  const target = store.findUserById(input.userId);
  if (!target) throw new AppError("NOT_FOUND", "Foydalanuvchi topilmadi");

  const now = new Date();
  if (input.active) {
    const base =
      target.isPro && target.proExpiresAt && target.proExpiresAt.getTime() > now.getTime()
        ? target.proExpiresAt
        : now;
    const expiry = new Date(base.getTime() + 30 * 24 * 60 * 60 * 1000);
    const updated = store.updateUser(target.id, { isPro: true, proExpiresAt: expiry });
    if (!updated) throw new AppError("NOT_FOUND", "Foydalanuvchi topilmadi");
    writeAudit(
      store,
      actorId,
      ADMIN_AUDIT_ACTIONS.USER_PRO_GRANTED,
      "USER",
      updated.id,
      `${updated.name} (${updated.email})`,
    );
    return toAdminUserDTO(updated);
  }

  if (!target.isPro && target.proExpiresAt === null) return toAdminUserDTO(target);
  const updated = store.updateUser(target.id, { isPro: false, proExpiresAt: null });
  if (!updated) throw new AppError("NOT_FOUND", "Foydalanuvchi topilmadi");
  writeAudit(
    store,
    actorId,
    ADMIN_AUDIT_ACTIONS.USER_PRO_REVOKED,
    "USER",
    updated.id,
    `${updated.name} (${updated.email})`,
  );
  return toAdminUserDTO(updated);
}

export function adminSetListingHidden(
  actorId: string,
  input: { listingId: string; hidden: boolean },
  store: MemoryStore = getStore(),
): AdminListingDTO {
  assertAdmin(actorId, store);
  const listing = store.getListing(input.listingId);
  if (!listing) throw new AppError("NOT_FOUND", "E'lon topilmadi");

  if (listing.hiddenByAdmin === input.hidden) {
    return toAdminListingDTO(store, listing);
  }

  const updated = store.updateListing(listing.id, { hiddenByAdmin: input.hidden });
  if (!updated) throw new AppError("NOT_FOUND", "E'lon topilmadi");
  writeAudit(
    store,
    actorId,
    input.hidden ? ADMIN_AUDIT_ACTIONS.LISTING_HIDDEN : ADMIN_AUDIT_ACTIONS.LISTING_RESTORED,
    "LISTING",
    updated.id,
    updated.title,
  );
  return toAdminListingDTO(store, updated);
}

export function adminReleaseOrder(
  actorId: string,
  input: { orderId: string; idempotencyKey: string },
  store: MemoryStore = getStore(),
): { ok: true } {
  assertAdmin(actorId, store);
  const order = store.getOrder(input.orderId);
  if (!order) throw new AppError("NOT_FOUND", "Buyurtma topilmadi");
  const wasCompleted = order.status === "COMPLETED";
  confirmRelease(actorId, input, store);
  if (!wasCompleted) {
    const listing = store.getListing(order.listingId);
    writeAudit(
      store,
      actorId,
      ADMIN_AUDIT_ACTIONS.ORDER_RELEASED,
      "ORDER",
      order.id,
      listing?.title ?? order.id,
    );
  }
  return { ok: true };
}

export function adminRefundOrder(
  actorId: string,
  input: { orderId: string; idempotencyKey: string },
  store: MemoryStore = getStore(),
): { ok: true } {
  assertAdmin(actorId, store);
  const order = store.getOrder(input.orderId);
  if (!order) throw new AppError("NOT_FOUND", "Buyurtma topilmadi");
  const wasRefunded = order.status === "REFUNDED";
  refundOrder(actorId, input, store);
  if (!wasRefunded) {
    const listing = store.getListing(order.listingId);
    writeAudit(
      store,
      actorId,
      ADMIN_AUDIT_ACTIONS.ORDER_REFUNDED,
      "ORDER",
      order.id,
      listing?.title ?? order.id,
    );
  }
  return { ok: true };
}
