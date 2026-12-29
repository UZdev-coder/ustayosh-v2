import type {
  ApplicationDTO,
  AuthorDTO,
  ListingDTO,
  MeDTO,
  MyApplicationDTO,
  OrderDTO,
  PublicUserDTO,
  ReviewDTO,
  TransactionDTO,
} from "@/lib/dto";
import { isProActive } from "@/lib/pro";
import type { Application, Listing, Order, Review, Transaction, User } from "@/lib/types";
import type { MemoryStore } from "../store";

export function toAuthorDTO(store: MemoryStore, userId: string): AuthorDTO {
  const user = store.findUserById(userId);
  if (!user) {
    return {
      id: userId,
      name: "Foydalanuvchi",
      image: null,
      region: null,
      isPro: false,
      ratingAvgX10: 0,
      ratingCount: 0,
    };
  }
  return {
    id: user.id,
    name: user.name,
    image: user.image,
    region: user.region,
    isPro: isProActive(user),
    ratingAvgX10: user.ratingAvgX10,
    ratingCount: user.ratingCount,
  };
}

export function toPublicUserDTO(user: User): PublicUserDTO {
  return {
    id: user.id,
    name: user.name,
    image: user.image,
    region: user.region,
    isPro: isProActive(user),
    ratingAvgX10: user.ratingAvgX10,
    ratingCount: user.ratingCount,
    bio: user.bio,
    createdAt: user.createdAt.toISOString(),
  };
}

export function toMeDTO(user: User): MeDTO {
  return {
    ...toPublicUserDTO(user),
    email: user.email,
    role: user.role,
    proExpiresAt: user.proExpiresAt ? user.proExpiresAt.toISOString() : null,
  };
}

export function toListingDTO(store: MemoryStore, listing: Listing): ListingDTO {
  return {
    id: listing.id,
    type: listing.type,
    title: listing.title,
    description: listing.description,
    category: listing.category,
    region: listing.region,
    status: listing.status,
    priceTiyin: listing.priceTiyin,
    skillOffered: listing.skillOffered ?? [],
    skillWanted: listing.skillWanted ?? [],
    createdAt: listing.createdAt.toISOString(),
    updatedAt: listing.updatedAt.toISOString(),
    avgRatingTenths: listing.avgRatingTenths,
    reviewCount: listing.reviewCount,
    viewCount: listing.viewCount,
    author: toAuthorDTO(store, listing.authorId),
  };
}

export function toApplicationDTO(store: MemoryStore, application: Application): ApplicationDTO {
  return {
    id: application.id,
    listingId: application.listingId,
    applicantId: application.applicantId,
    message: application.message,
    proposedPriceTiyin: application.proposedPriceTiyin,
    status: application.status,
    createdAt: application.createdAt.toISOString(),
    applicant: toAuthorDTO(store, application.applicantId),
  };
}

export function toMyApplicationDTO(
  store: MemoryStore,
  application: Application,
): MyApplicationDTO | null {
  const listing = store.getListing(application.listingId);
  if (!listing) return null;
  return {
    ...toApplicationDTO(store, application),
    listing: {
      id: listing.id,
      title: listing.title,
      type: listing.type,
      status: listing.status,
      priceTiyin: listing.priceTiyin,
      region: listing.region,
      authorName: store.findUserById(listing.authorId)?.name ?? "-",
    },
  };
}

export function toOrderDTO(store: MemoryStore, order: Order, viewerId: string): OrderDTO | null {
  if (order.clientId !== viewerId && order.performerId !== viewerId) return null;
  const listing = store.getListing(order.listingId);
  const viewerIsClient = order.clientId === viewerId;
  const counterpartId = viewerIsClient ? order.performerId : order.clientId;
  const counterpart = store.findUserById(counterpartId);

  return {
    id: order.id,
    listingId: order.listingId,
    listingTitle: listing?.title ?? "E'lon o'chirilgan",
    listingType: listing?.type ?? "ISH_BOR",
    listingRegion: listing?.region ?? null,
    clientId: order.clientId,
    performerId: order.performerId,
    applicationId: order.applicationId,
    status: order.status,
    amountTiyin: order.amountTiyin,
    commissionBps: order.commissionBps,
    commissionTiyin: order.commissionTiyin,
    performerPayoutTiyin: order.performerPayoutTiyin,
    createdAt: order.createdAt.toISOString(),
    updatedAt: order.updatedAt.toISOString(),
    completedAt: order.completedAt ? order.completedAt.toISOString() : null,
    viewerRole: viewerIsClient ? "client" : "performer",
    counterpart: {
      id: counterpartId,
      name: counterpart?.name ?? "Foydalanuvchi",
      image: counterpart?.image ?? null,
    },
    reviewLeft: Boolean(store.getReview(order.id, viewerId)),
    reviewFromCounterpart: Boolean(store.getReview(order.id, counterpartId)),
    events: store.listEscrowEventsForOrder(order.id).map((event) => ({
      id: event.id,
      eventType: event.eventType,
      createdAt: event.createdAt.toISOString(),
    })),
  };
}

export function toReviewDTO(store: MemoryStore, review: Review): ReviewDTO {
  const author = store.findUserById(review.authorId);
  const order = store.getOrder(review.orderId);
  const listing = order ? store.getListing(order.listingId) : null;
  return {
    id: review.id,
    orderId: review.orderId,
    authorId: review.authorId,
    targetUserId: review.targetUserId,
    rating: review.rating,
    comment: review.comment,
    createdAt: review.createdAt.toISOString(),
    author: {
      id: review.authorId,
      name: author?.name ?? "Foydalanuvchi",
      image: author?.image ?? null,
    },
    listingTitle: listing?.title ?? null,
  };
}

export function toTransactionDTO(txn: Transaction): TransactionDTO {
  return {
    id: txn.id,
    orderId: txn.orderId,
    kind: txn.kind,
    status: txn.status,
    amountTiyin: txn.amountTiyin,
    createdAt: txn.createdAt.toISOString(),
  };
}
