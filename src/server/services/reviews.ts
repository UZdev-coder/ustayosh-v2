import type { ReviewDTO } from "@/lib/dto";
import { reviewInputSchema, type ReviewInput } from "@/lib/types";
import { AppError } from "../errors";
import { getStore, type MemoryStore } from "../store";
import { toReviewDTO } from "./serialize";

/**
 * Leave a review for the counterparty of a COMPLETED order.
 * - Only the two participants may review.
 * - The target is derived server-side (never trusted from the client).
 * - One review per (order, author).
 * - Ratings are updated with integer tenths math: 48 = 4.8.
 */
export function createReview(
  authorId: string,
  input: ReviewInput,
  store: MemoryStore = getStore(),
): ReviewDTO {
  const data = reviewInputSchema.parse(input);
  const order = store.getOrder(data.orderId);
  if (!order) throw new AppError("NOT_FOUND", "Buyurtma topilmadi");

  if (authorId !== order.clientId && authorId !== order.performerId) {
    throw new AppError("FORBIDDEN", "Faqat buyurtma ishtirokchilari sharh qoldirishi mumkin");
  }
  if (order.status !== "COMPLETED") {
    throw new AppError("CONFLICT", "Sharh faqat yakunlangan buyurtmadan keyin qoldiriladi");
  }

  const targetUserId = authorId === order.clientId ? order.performerId : order.clientId;
  if (store.getReview(order.id, authorId)) {
    throw new AppError("CONFLICT", "Siz bu buyurtmaga allaqachon sharh qoldirgansiz");
  }

  const review = store.createReview({
    orderId: order.id,
    authorId,
    targetUserId,
    rating: data.rating,
    comment: data.comment,
  });

  // Incremental rating update in tenths: newAvg = (oldAvg*count + rating*10) / (count+1)
  const target = store.findUserById(targetUserId);
  if (target) {
    const newCount = target.ratingCount + 1;
    const newAvgX10 = Math.round(
      (target.ratingAvgX10 * target.ratingCount + data.rating * 10) / newCount,
    );
    store.updateUser(target.id, { ratingAvgX10: newAvgX10, ratingCount: newCount });
  }

  // Listing-level reputation tracks reviews of the performer on that listing.
  const listing = store.getListing(order.listingId);
  if (listing && targetUserId === order.performerId) {
    const newCount = listing.reviewCount + 1;
    const newAvgTenths = Math.round(
      (listing.avgRatingTenths * listing.reviewCount + data.rating * 10) / newCount,
    );
    store.updateListing(listing.id, { avgRatingTenths: newAvgTenths, reviewCount: newCount });
  }

  return toReviewDTO(store, review);
}

export function listReviewsForUser(
  userId: string,
  store: MemoryStore = getStore(),
): ReviewDTO[] {
  return store.listReviewsForTarget(userId).map((review) => toReviewDTO(store, review));
}
