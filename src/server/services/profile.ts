import type { MeDTO, ProfileDTO, TransactionDTO } from "@/lib/dto";
import { isProActive } from "@/lib/pro";
import {
  PRO_SUBSCRIPTION_PRICE_TIYIN,
  type ProfileInput,
  type User,
} from "@/lib/types";
import { updateProfileInputSchema } from "@/lib/types";
import { AppError } from "../errors";
import { getStore, type MemoryStore } from "../store";
import {
  toListingDTO,
  toMeDTO,
  toPublicUserDTO,
  toReviewDTO,
  toTransactionDTO,
} from "./serialize";

const DAY_MS = 24 * 60 * 60 * 1000;
const ACTIVE_ORDER_STATUSES = new Set(["CREATED", "FUNDED", "IN_PROGRESS", "SUBMITTED", "DISPUTED"]);

export function getProfile(
  userId: string,
  viewerId?: string | null,
  store: MemoryStore = getStore(),
): ProfileDTO {
  const user = store.findUserById(userId);
  if (!user) throw new AppError("NOT_FOUND", "Foydalanuvchi topilmadi");
  const isSelf = Boolean(viewerId && viewerId === userId);

  const allOrders = store.listOrders();
  const completedAsPerformer = allOrders.filter(
    (o) => o.performerId === userId && o.status === "COMPLETED",
  );
  const completedAsClient = allOrders.filter(
    (o) => o.clientId === userId && o.status === "COMPLETED",
  );
  const activeOrders = allOrders.filter(
    (o) =>
      (o.clientId === userId || o.performerId === userId) && ACTIVE_ORDER_STATUSES.has(o.status),
  );
  const totalEarnedTiyin = completedAsPerformer.reduce(
    (sum, o) => sum + o.performerPayoutTiyin,
    0,
  );

  const ownListings = store.listListingsByAuthor(userId);
  const listings = ownListings
    .filter(
      (listing) =>
        isSelf ||
        (!listing.hiddenByAdmin &&
          (listing.status === "OPEN" || listing.status === "COMPLETED")),
    )
    .map((listing) => toListingDTO(store, listing));

  const reviews = store
    .listReviewsForTarget(userId)
    .map((review) => toReviewDTO(store, review));

  const transactions: TransactionDTO[] = isSelf
    ? store.listTransactionsByUser(userId).map(toTransactionDTO)
    : [];

  const analytics = isSelf
    ? {
        listingViews: ownListings.reduce((sum, listing) => sum + listing.viewCount, 0),
        applicationsReceived: ownListings.reduce(
          (sum, listing) => sum + store.listApplicationsForListing(listing.id).length,
          0,
        ),
      }
    : null;

  return {
    user: isSelf ? toMeDTO(user) : toPublicUserDTO(user),
    isSelf,
    listings,
    reviews,
    stats: {
      completedAsPerformer: completedAsPerformer.length,
      completedAsClient: completedAsClient.length,
      activeOrders: activeOrders.length,
      totalEarnedTiyin,
      openListings: listings.filter((l) => l.status === "OPEN").length,
    },
    analytics,
    transactions,
  };
}

export function updateProfile(
  userId: string,
  input: ProfileInput,
  store: MemoryStore = getStore(),
): MeDTO {
  const data = updateProfileInputSchema.parse(input);
  const updated = store.updateUser(userId, {
    name: data.name,
    region: data.region,
    bio: data.bio,
    image: data.image && data.image.trim().length > 0 ? data.image.trim() : null,
  });
  if (!updated) throw new AppError("NOT_FOUND", "Foydalanuvchi topilmadi");
  return toMeDTO(updated);
}

export interface ProUpgradeResult {
  user: MeDTO;
  transaction: TransactionDTO;
  replayed: boolean;
}

/**
 * Mock PRO subscription purchase: 29 000 so'm / month, charged once per
 * idempotency key. Extends from the current expiry when still active.
 */
export function upgradeToPro(
  userId: string,
  idempotencyKey: string,
  store: MemoryStore = getStore(),
): ProUpgradeResult {
  const user = store.findUserById(userId);
  if (!user) throw new AppError("UNAUTHORIZED", "Avval tizimga kiring");

  const key = `pro:${userId}:${idempotencyKey}`;
  const existing = store.findTransactionByIdempotencyKey(key);
  if (existing) {
    return {
      user: toMeDTO(user),
      transaction: toTransactionDTO(existing),
      replayed: true,
    };
  }

  const now = new Date();
  const base =
    user.proExpiresAt && user.proExpiresAt.getTime() > now.getTime() ? user.proExpiresAt : now;
  const newExpiry = new Date(base.getTime() + 30 * DAY_MS);

  const transaction = store.createTransaction({
    orderId: null,
    userId,
    provider: "MOCK",
    kind: "PRO_SUBSCRIPTION",
    status: "COMPLETED",
    amountTiyin: PRO_SUBSCRIPTION_PRICE_TIYIN,
    externalId: `mock_pro_${userId}_${now.getTime()}`,
    idempotencyKey: key,
    meta: JSON.stringify({ months: 1, plan: "PRO" }),
  });

  const updated = store.updateUser(userId, { isPro: true, proExpiresAt: newExpiry });
  if (!updated) throw new AppError("NOT_FOUND", "Foydalanuvchi topilmadi");

  return {
    user: toMeDTO(updated),
    transaction: toTransactionDTO(transaction),
    replayed: false,
  };
}

/** True when the user's PRO subscription is active (not expired). */
export function hasActivePro(user: User, now: Date = new Date()): boolean {
  return isProActive(user, now);
}
