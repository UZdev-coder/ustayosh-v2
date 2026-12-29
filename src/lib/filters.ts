// Pure feed filtering + search logic (shared by the in-memory store and tests).

import type { FeedFilter, Listing } from "./types";

/** Normalize text for search: lowercase and unify apostrophe variants. */
export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\u2018\u2019\u02BB\u02BC\u0060\u00B4]/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

export interface FilterableListing extends Listing {
  authorName?: string;
}

/**
 * Apply feed filters (type, region, category, text query) and sorting.
 * Text search covers title, description, category and skill tags.
 */
export function filterListings<T extends FilterableListing>(
  listings: readonly T[],
  filter: Partial<FeedFilter>,
): T[] {
  const type = filter.type ?? "ALL";
  const category = filter.category ?? "ALL";
  const q = normalizeSearchText(filter.q ?? "");
  const sort = filter.sort ?? "newest";

  const result = listings.filter((listing) => {
    if (listing.status !== "OPEN") return false;
    if (listing.hiddenByAdmin) return false;
    if (type !== "ALL" && listing.type !== type) return false;
    if (filter.region && listing.region !== filter.region) return false;
    if (category !== "ALL" && listing.category !== category) return false;
    if (q.length > 0) {
      const haystack = normalizeSearchText(
        [
          listing.title,
          listing.description,
          listing.category ?? "",
          listing.region,
          ...(listing.skillOffered ?? []),
          ...(listing.skillWanted ?? []),
          listing.authorName ?? "",
        ].join(" "),
      );
      const tokens = q.split(" ").filter(Boolean);
      if (!tokens.every((token) => haystack.includes(token))) return false;
    }
    return true;
  });

  result.sort((a, b) => {
    switch (sort) {
      case "price_asc":
        return (a.priceTiyin ?? Number.MAX_SAFE_INTEGER) - (b.priceTiyin ?? Number.MAX_SAFE_INTEGER);
      case "price_desc":
        return (b.priceTiyin ?? -1) - (a.priceTiyin ?? -1);
      case "rating":
        return b.avgRatingTenths - a.avgRatingTenths || b.createdAt.getTime() - a.createdAt.getTime();
      case "newest":
      default:
        return b.createdAt.getTime() - a.createdAt.getTime();
    }
  });

  return result;
}
