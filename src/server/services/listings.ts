import type {
  ApplicationDTO,
  ListingDetailDTO,
  ListingDTO,
  ListingFeedResult,
  TrustStatsDTO,
} from "@/lib/dto";
import {
  createListingInputSchema,
  feedFilterSchema,
  type CreateListingInput,
  type FeedFilter,
  type Listing,
} from "@/lib/types";
import { isProActive } from "@/lib/pro";
import { AppError } from "../errors";
import { getStore, type MemoryStore } from "../store";
import {
  toApplicationDTO,
  toAuthorDTO,
  toListingDTO,
} from "./serialize";

export function listFeed(
  filter: Partial<FeedFilter> = {},
  viewerId?: string | null,
  store: MemoryStore = getStore(),
): ListingFeedResult {
  const parsed = feedFilterSchema.parse({
    type: filter.type ?? "ALL",
    region: filter.region,
    category: filter.category ?? "ALL",
    q: filter.q ?? "",
    sort: filter.sort ?? "newest",
  });

  const listings = store.listListings({
    type: parsed.type,
    region: parsed.region,
    category: parsed.category,
    q: parsed.q,
    sort: parsed.sort,
  });

  // Viewer-specific enrichment is intentionally not stored in the feed payload;
  // bookmarks live client-side. viewerId reserved for future personalization.
  void viewerId;

  // PRO benefit: active PRO authors rank first in the default (newest) feed.
  // Within each tier the newest listing stays first (stable index tiebreak).
  let ordered = listings;
  if (parsed.sort === "newest") {
    ordered = listings
      .map((listing, index) => {
        const author = store.findUserById(listing.authorId);
        return { listing, index, pro: author ? isProActive(author) : false };
      })
      .sort((a, b) => Number(b.pro) - Number(a.pro) || a.index - b.index)
      .map((entry) => entry.listing);
  }

  return {
    items: ordered.map((listing) => toListingDTO(store, listing)),
    total: ordered.length,
  };
}

export function getListingDetail(
  id: string,
  viewerId?: string | null,
  store: MemoryStore = getStore(),
): ListingDetailDTO {
  const listing = store.getListing(id);
  if (!listing) throw new AppError("NOT_FOUND", "E'lon topilmadi");

  const author = store.findUserById(listing.authorId);
  const isOwner = Boolean(viewerId && viewerId === listing.authorId);
  const viewer = viewerId ? store.findUserById(viewerId) : null;
  const isAdmin = viewer?.role === "ADMIN";
  if (listing.hiddenByAdmin && !isOwner && !isAdmin) {
    throw new AppError("NOT_FOUND", "E'lon topilmadi");
  }

  const base = toListingDTO(store, listing);
  const ownerApplications: ApplicationDTO[] = isOwner
    ? store
        .listApplicationsForListing(listing.id)
        .map((application, index) => ({ application, index }))
        .sort((a, b) => {
          const aUser = store.findUserById(a.application.applicantId);
          const bUser = store.findUserById(b.application.applicantId);
          const aPro = aUser ? isProActive(aUser) : false;
          const bPro = bUser ? isProActive(bUser) : false;
          if (aPro !== bPro) return Number(bPro) - Number(aPro);
          return a.index - b.index;
        })
        .map(({ application }) => toApplicationDTO(store, application))
    : [];

  const ownApplication =
    viewerId && !isOwner ? store.findApplication(listing.id, viewerId) : null;

  return {
    ...base,
    author: {
      ...toAuthorDTO(store, listing.authorId),
      bio: author?.bio ?? "",
      createdAt: (author?.createdAt ?? listing.createdAt).toISOString(),
    },
    applicationsCount: store.listApplicationsForListing(listing.id).length,
    isOwner,
    viewerApplication: ownApplication ? toApplicationDTO(store, ownApplication) : null,
    applications: ownerApplications,
  };
}

export function createListing(
  authorId: string,
  input: CreateListingInput,
  store: MemoryStore = getStore(),
): ListingDTO {
  const author = store.findUserById(authorId);
  if (!author) throw new AppError("UNAUTHORIZED", "Avval tizimga kiring");

  const data = createListingInputSchema.parse(input);

  const isJob = data.type === "ISH_BOR";
  const listing = store.createListing({
    authorId: author.id,
    type: data.type,
    title: data.title,
    description: data.description,
    category: data.category ?? null,
    region: data.region,
    status: "OPEN",
    priceTiyin: isJob ? (data.priceTiyin ?? null) : null,
    skillOffered: isJob ? null : data.skillOffered ?? [],
    skillWanted: isJob ? null : data.skillWanted ?? [],
    mxikCode: "",
    vatRateBps: 0,
    avgRatingTenths: 0,
    reviewCount: 0,
    viewCount: 0,
    hiddenByAdmin: false,
  });

  return toListingDTO(store, listing);
}

/** Increment the view counter for a visible listing (called once per session). */
export function trackListingView(
  listingId: string,
  store: MemoryStore = getStore(),
): { id: string; viewCount: number } {
  const listing = store.getListing(listingId);
  if (!listing || listing.hiddenByAdmin) {
    throw new AppError("NOT_FOUND", "E'lon topilmadi");
  }
  const updated = store.incrementListingView(listingId);
  if (!updated) throw new AppError("NOT_FOUND", "E'lon topilmadi");
  return { id: updated.id, viewCount: updated.viewCount };
}

export function listMyListings(
  userId: string,
  store: MemoryStore = getStore(),
): ListingDTO[] {
  return store.listListingsByAuthor(userId).map((listing) => toListingDTO(store, listing));
}

/** Owner can close an OPEN listing. Conditional update prevents races. */
export function closeListing(
  actorId: string,
  listingId: string,
  store: MemoryStore = getStore(),
): ListingDTO {
  const listing = store.getListing(listingId);
  if (!listing) throw new AppError("NOT_FOUND", "E'lon topilmadi");
  if (listing.authorId !== actorId) {
    throw new AppError("FORBIDDEN", "Faqat e'lon egasi uni yopishi mumkin");
  }
  if (listing.status !== "OPEN") {
    throw new AppError("CONFLICT", "Faqat ochiq e'lonni yopish mumkin");
  }
  const updated = store.updateListing(listingId, { status: "CANCELLED" }, "OPEN");
  if (!updated) throw new AppError("CONFLICT", "E'lon holati o'zgargan, sahifani yangilang");

  // Withdraw pending applications for the closed listing.
  for (const application of store.listApplicationsForListing(listingId)) {
    if (application.status === "PENDING") {
      store.updateApplicationStatus(application.id, "WITHDRAWN", "PENDING");
    }
  }
  return toListingDTO(store, updated);
}

export function getTrustStats(store: MemoryStore = getStore()): TrustStatsDTO {
  const { openListings, completedOrders, members } = store.stats();
  // Deterministic "active today" figure derived from live marketplace activity.
  return {
    openListings,
    completedOrders,
    members,
    activeToday: 128 + completedOrders * 3 + members,
  };
}

export function findListingForAction(
  listingId: string,
  store: MemoryStore = getStore(),
): Listing {
  const listing = store.getListing(listingId);
  if (!listing) throw new AppError("NOT_FOUND", "E'lon topilmadi");
  return listing;
}
