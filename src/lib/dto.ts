// Data-transfer objects returned by tRPC procedures and passed to client components.
// Dates are ISO strings so server and client types match after JSON serialization.

import type {
  AdminAuditAction,
  AdminAuditTarget,
  ApplicationStatus,
  Category,
  ListingStatus,
  ListingType,
  OrderStatus,
  Region,
  TransactionKind,
  TransactionStatus,
  UserRole,
} from "./types";

export interface AuthorDTO {
  id: string;
  name: string;
  image: string | null;
  region: Region | null;
  isPro: boolean;
  ratingAvgX10: number;
  ratingCount: number;
}

export interface PublicUserDTO extends AuthorDTO {
  bio: string;
  createdAt: string;
}

export interface MeDTO extends PublicUserDTO {
  email: string;
  role: UserRole;
  proExpiresAt: string | null;
}

export interface ListingDTO {
  id: string;
  type: ListingType;
  title: string;
  description: string;
  category: Category | null;
  region: Region;
  status: ListingStatus;
  priceTiyin: number | null;
  skillOffered: string[];
  skillWanted: string[];
  createdAt: string;
  updatedAt: string;
  avgRatingTenths: number;
  reviewCount: number;
  viewCount: number;
  author: AuthorDTO;
}

export interface ApplicationDTO {
  id: string;
  listingId: string;
  applicantId: string;
  message: string;
  proposedPriceTiyin: number | null;
  status: ApplicationStatus;
  createdAt: string;
  applicant: AuthorDTO;
}

export interface ListingDetailDTO extends ListingDTO {
  author: AuthorDTO & { bio: string; createdAt: string };
  applicationsCount: number;
  isOwner: boolean;
  viewerApplication: ApplicationDTO | null;
  /** Present only when the viewer owns the listing. */
  applications: ApplicationDTO[];
}

export interface EscrowEventDTO {
  id: string;
  eventType: string;
  createdAt: string;
}

export interface OrderDTO {
  id: string;
  listingId: string;
  listingTitle: string;
  listingType: ListingType;
  listingRegion: Region | null;
  clientId: string;
  performerId: string;
  applicationId: string | null;
  status: OrderStatus;
  amountTiyin: number;
  commissionBps: number;
  commissionTiyin: number;
  performerPayoutTiyin: number;
  createdAt: string;
  updatedAt: string;
  completedAt: string | null;
  viewerRole: "client" | "performer";
  counterpart: { id: string; name: string; image: string | null };
  reviewLeft: boolean;
  reviewFromCounterpart: boolean;
  events: EscrowEventDTO[];
}

export interface ReviewDTO {
  id: string;
  orderId: string;
  authorId: string;
  targetUserId: string;
  rating: number;
  comment: string;
  createdAt: string;
  author: { id: string; name: string; image: string | null };
  listingTitle: string | null;
}

export interface TransactionDTO {
  id: string;
  orderId: string | null;
  kind: TransactionKind;
  status: TransactionStatus;
  amountTiyin: number;
  createdAt: string;
}

export interface ProfileAnalyticsDTO {
  listingViews: number;
  applicationsReceived: number;
}

export interface ProfileDTO {
  user: PublicUserDTO | MeDTO;
  isSelf: boolean;
  listings: ListingDTO[];
  reviews: ReviewDTO[];
  stats: {
    completedAsPerformer: number;
    completedAsClient: number;
    activeOrders: number;
    totalEarnedTiyin: number;
    openListings: number;
  };
  analytics: ProfileAnalyticsDTO | null;
  transactions: TransactionDTO[];
}

export interface AdminStatsDTO {
  users: number;
  proUsers: number;
  listings: number;
  openListings: number;
  hiddenListings: number;
  orders: number;
  activeOrders: number;
  disputes: number;
  escrowHeldTiyin: number;
  gmvTiyin: number;
  commissionTiyin: number;
  proRevenueTiyin: number;
}

export interface AdminUserDTO {
  id: string;
  name: string;
  email: string;
  image: string | null;
  role: UserRole;
  proActive: boolean;
  proExpiresAt: string | null;
  region: Region | null;
  ratingAvgX10: number;
  ratingCount: number;
  createdAt: string;
}

export interface AdminListingDTO {
  id: string;
  title: string;
  type: ListingType;
  status: ListingStatus;
  region: Region;
  priceTiyin: number | null;
  authorId: string;
  authorName: string;
  hiddenByAdmin: boolean;
  viewCount: number;
  applicationsCount: number;
  createdAt: string;
}

export interface AdminOrderDTO {
  id: string;
  listingId: string;
  listingTitle: string;
  listingType: ListingType;
  status: OrderStatus;
  amountTiyin: number;
  commissionTiyin: number;
  performerPayoutTiyin: number;
  client: { id: string; name: string };
  performer: { id: string; name: string };
  createdAt: string;
  updatedAt: string;
  canRelease: boolean;
  canRefund: boolean;
}

export interface AdminAuditLogDTO {
  id: string;
  actorId: string;
  actorName: string;
  action: AdminAuditAction;
  targetType: AdminAuditTarget;
  targetId: string;
  targetLabel: string;
  createdAt: string;
}

export interface AdminOverviewDTO {
  stats: AdminStatsDTO;
  orders: AdminOrderDTO[];
  users: AdminUserDTO[];
  listings: AdminListingDTO[];
  audit: AdminAuditLogDTO[];
}

export interface TrustStatsDTO {
  openListings: number;
  completedOrders: number;
  members: number;
  activeToday: number;
}

export interface ListingFeedResult {
  items: ListingDTO[];
  total: number;
}

export interface MyApplicationDTO extends ApplicationDTO {
  listing: {
    id: string;
    title: string;
    type: ListingType;
    status: ListingStatus;
    priceTiyin: number | null;
    region: Region;
    authorName: string;
  };
}
