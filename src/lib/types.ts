// Domain types and validation schemas for UstaYosh.
// Money is always integer tiyin (100 tiyin = 1 UZS). Never use float for money.

import { z } from "zod";

/* -------------------------------------------------------------------------- */
/* Enums                                                                      */
/* -------------------------------------------------------------------------- */

export const REGIONS = {
  TASHKENT: "TASHKENT",
  SAMARKAND: "SAMARKAND",
  BUKHARA: "BUKHARA",
  ANDIJAN: "ANDIJAN",
  FERGANA: "FERGANA",
  NAMANGAN: "NAMANGAN",
  KHOREZM: "KHOREZM",
  NAVOIY: "NAVOIY",
  KASHKADARYA: "KASHKADARYA",
  SURKHANDARYA: "SURKHANDARYA",
  JIZZAKH: "JIZZAKH",
  SYRDARYA: "SYRDARYA",
  KARAKALPAKSTAN: "KARAKALPAKSTAN",
} as const;
export type Region = (typeof REGIONS)[keyof typeof REGIONS];

export const LISTING_TYPES = { ISH_BOR: "ISH_BOR", ALMASHUV: "ALMASHUV" } as const;
export type ListingType = (typeof LISTING_TYPES)[keyof typeof LISTING_TYPES];

export const LISTING_STATUSES = {
  DRAFT: "DRAFT",
  OPEN: "OPEN",
  ASSIGNED: "ASSIGNED",
  COMPLETED: "COMPLETED",
  CANCELLED: "CANCELLED",
} as const;
export type ListingStatus = (typeof LISTING_STATUSES)[keyof typeof LISTING_STATUSES];

export const APPLICATION_STATUSES = {
  PENDING: "PENDING",
  ACCEPTED: "ACCEPTED",
  REJECTED: "REJECTED",
  WITHDRAWN: "WITHDRAWN",
} as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[keyof typeof APPLICATION_STATUSES];

export const ORDER_STATUSES = {
  CREATED: "CREATED",
  FUNDED: "FUNDED",
  IN_PROGRESS: "IN_PROGRESS",
  SUBMITTED: "SUBMITTED",
  COMPLETED: "COMPLETED",
  DISPUTED: "DISPUTED",
  CANCELLED: "CANCELLED",
  REFUNDED: "REFUNDED",
} as const;
export type OrderStatus = (typeof ORDER_STATUSES)[keyof typeof ORDER_STATUSES];

export const TRANSACTION_PROVIDERS = {
  MOCK: "MOCK",
  PAYME: "PAYME",
  CLICK: "CLICK",
  UZUM: "UZUM",
} as const;
export type TransactionProvider = (typeof TRANSACTION_PROVIDERS)[keyof typeof TRANSACTION_PROVIDERS];

export const TRANSACTION_KINDS = {
  ESCROW_HOLD: "ESCROW_HOLD",
  ESCROW_RELEASE: "ESCROW_RELEASE",
  REFUND: "REFUND",
  PRO_SUBSCRIPTION: "PRO_SUBSCRIPTION",
} as const;
export type TransactionKind = (typeof TRANSACTION_KINDS)[keyof typeof TRANSACTION_KINDS];

export const TRANSACTION_STATUSES = {
  PENDING: "PENDING",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
  CANCELLED: "CANCELLED",
} as const;
export type TransactionStatus = (typeof TRANSACTION_STATUSES)[keyof typeof TRANSACTION_STATUSES];

export const USER_ROLES = { USER: "USER", ADMIN: "ADMIN" } as const;
export type UserRole = (typeof USER_ROLES)[keyof typeof USER_ROLES];

export const ADMIN_AUDIT_ACTIONS = {
  USER_ROLE_SET: "USER_ROLE_SET",
  USER_PRO_GRANTED: "USER_PRO_GRANTED",
  USER_PRO_REVOKED: "USER_PRO_REVOKED",
  LISTING_HIDDEN: "LISTING_HIDDEN",
  LISTING_RESTORED: "LISTING_RESTORED",
  ORDER_RELEASED: "ORDER_RELEASED",
  ORDER_REFUNDED: "ORDER_REFUNDED",
} as const;
export type AdminAuditAction =
  (typeof ADMIN_AUDIT_ACTIONS)[keyof typeof ADMIN_AUDIT_ACTIONS];

export const ADMIN_AUDIT_TARGETS = {
  USER: "USER",
  LISTING: "LISTING",
  ORDER: "ORDER",
} as const;
export type AdminAuditTarget =
  (typeof ADMIN_AUDIT_TARGETS)[keyof typeof ADMIN_AUDIT_TARGETS];

export const DEFAULT_COMMISSION_BPS = 500; // 5%
export const MIN_COMMISSION_BPS = 500;
export const MAX_COMMISSION_BPS = 1000;
export const PRO_SUBSCRIPTION_PRICE_TIYIN = 2_900_000; // 29 000 so'm / month

/* -------------------------------------------------------------------------- */
/* Categories                                                                 */
/* -------------------------------------------------------------------------- */

export const CATEGORIES = ["SMM", "Dizayn", "IT", "Video", "Tarjima"] as const;
export type Category = (typeof CATEGORIES)[number];

/* -------------------------------------------------------------------------- */
/* Domain entities (mirror Drizzle schema)                                    */
/* -------------------------------------------------------------------------- */

export interface User {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image: string | null;
  passwordHash: string;
  role: UserRole;
  region: Region | null;
  bio: string;
  isPro: boolean;
  proExpiresAt: Date | null;
  ratingAvgX10: number; // 45 = 4.5
  ratingCount: number;
  sessionVersion: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface Account {
  provider: string;
  providerAccountId: string;
  userId: string;
}

export interface Session {
  sessionToken: string;
  userId: string;
  expires: Date;
}

export interface VerificationToken {
  identifier: string;
  token: string;
  expires: Date;
}

export interface Listing {
  id: string;
  authorId: string;
  type: ListingType;
  title: string;
  description: string;
  category: Category | null;
  region: Region;
  status: ListingStatus;
  priceTiyin: number | null; // required for ISH_BOR, null for ALMASHUV
  skillOffered: string[] | null; // ALMASHUV
  skillWanted: string[] | null; // ALMASHUV
  mxikCode: string;
  vatRateBps: number;
  avgRatingTenths: number;
  reviewCount: number;
  viewCount: number;
  hiddenByAdmin: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface Application {
  id: string;
  listingId: string;
  applicantId: string;
  message: string;
  proposedPriceTiyin: number | null;
  status: ApplicationStatus;
  createdAt: Date;
}

export interface Order {
  id: string;
  listingId: string;
  clientId: string;
  performerId: string;
  applicationId: string | null;
  status: OrderStatus;
  amountTiyin: number;
  commissionBps: number;
  commissionTiyin: number;
  performerPayoutTiyin: number;
  createdAt: Date;
  updatedAt: Date;
  completedAt: Date | null;
}

export interface Transaction {
  id: string;
  orderId: string | null;
  userId: string;
  provider: TransactionProvider;
  kind: TransactionKind;
  status: TransactionStatus;
  amountTiyin: number;
  externalId: string | null;
  idempotencyKey: string;
  meta: string;
  createdAt: Date;
}

export interface Review {
  id: string;
  orderId: string;
  authorId: string;
  targetUserId: string;
  rating: number; // 1-5
  comment: string;
  createdAt: Date;
}

export interface EscrowEvent {
  id: string;
  orderId: string;
  eventType: string;
  payload: string;
  idempotencyKey: string;
  createdAt: Date;
}

export interface Referral {
  id: string;
  referrerId: string;
  referredUserId: string;
  bonusTiyin: number;
  createdAt: Date;
}

export interface AdminAuditLog {
  id: string;
  actorId: string;
  action: AdminAuditAction;
  targetType: AdminAuditTarget;
  targetId: string;
  meta: string;
  createdAt: Date;
}

/* -------------------------------------------------------------------------- */
/* Zod schemas (validation at every input / API boundary)                     */
/* -------------------------------------------------------------------------- */

export const regionSchema = z.enum(REGIONS);
export const listingTypeSchema = z.enum(LISTING_TYPES);
export const listingStatusSchema = z.enum(LISTING_STATUSES);
export const applicationStatusSchema = z.enum(APPLICATION_STATUSES);
export const orderStatusSchema = z.enum(ORDER_STATUSES);
export const transactionProviderSchema = z.enum(TRANSACTION_PROVIDERS);
export const transactionKindSchema = z.enum(TRANSACTION_KINDS);
export const transactionStatusSchema = z.enum(TRANSACTION_STATUSES);
export const userRoleSchema = z.enum(USER_ROLES);
export const categorySchema = z.enum(CATEGORIES);

export const commissionBpsSchema = z
  .number()
  .int()
  .min(MIN_COMMISSION_BPS)
  .max(MAX_COMMISSION_BPS);

export const feedFilterSchema = z.object({
  type: z.enum(["ALL", "ISH_BOR", "ALMASHUV"]).default("ALL"),
  region: regionSchema.optional(),
  category: z.enum(["ALL", ...CATEGORIES]).default("ALL"),
  q: z.string().trim().max(120).default(""),
  sort: z.enum(["newest", "price_asc", "price_desc", "rating"]).default("newest"),
});
export type FeedFilter = z.infer<typeof feedFilterSchema>;

export const createListingInputSchema = z
  .object({
    type: listingTypeSchema,
    title: z.string().trim().min(4).max(120),
    description: z.string().trim().min(10).max(3000),
    category: categorySchema.nullable().optional(),
    region: regionSchema,
    priceTiyin: z.number().int().min(1).nullable().optional(),
    skillOffered: z.array(z.string().trim().min(1).max(40)).max(8).nullable().optional(),
    skillWanted: z.array(z.string().trim().min(1).max(40)).max(8).nullable().optional(),
  })
  .superRefine((value, ctx) => {
    if (value.type === "ISH_BOR") {
      if (value.priceTiyin == null || value.priceTiyin < 1) {
        ctx.addIssue({
          code: "custom",
          path: ["priceTiyin"],
          message: "ISH_BOR listing requires a positive budget",
        });
      }
    } else {
      if (!value.skillOffered || value.skillOffered.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["skillOffered"],
          message: "ALMASHUV listing requires at least one offered skill",
        });
      }
      if (!value.skillWanted || value.skillWanted.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["skillWanted"],
          message: "ALMASHUV listing requires at least one wanted skill",
        });
      }
    }
  });
export type CreateListingInput = z.infer<typeof createListingInputSchema>;

export const applyInputSchema = z.object({
  message: z.string().trim().min(5).max(2000),
  proposedPriceTiyin: z.number().int().min(1).nullable().optional(),
});
export type ApplyInput = z.infer<typeof applyInputSchema>;

export const reviewInputSchema = z.object({
  orderId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).default(""),
});

export const registerInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  email: z.email().max(160),
  password: z.string().min(8).max(200),
  region: regionSchema.optional(),
});

export const loginInputSchema = z.object({
  email: z.email().max(160),
  password: z.string().min(1).max(200),
});

export const updateProfileInputSchema = z.object({
  name: z.string().trim().min(2).max(80),
  region: regionSchema.nullable(),
  bio: z.string().trim().max(600),
  image: z.string().trim().max(300).nullable(),
});

export const escrowActionInputSchema = z.object({
  orderId: z.string().min(1),
  idempotencyKey: z.string().min(8).max(120),
  note: z.string().trim().max(500).optional(),
});
export type EscrowActionInput = z.infer<typeof escrowActionInputSchema>;

export type ProfileInput = z.infer<typeof updateProfileInputSchema>;
export type ReviewInput = z.infer<typeof reviewInputSchema>;
export type RegisterInput = z.infer<typeof registerInputSchema>;
export type LoginInput = z.infer<typeof loginInputSchema>;
