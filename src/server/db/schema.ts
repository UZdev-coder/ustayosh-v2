/*
 * src/server/db/schema.ts - Drizzle ORM schema for UstaYosh (PostgreSQL / Neon).
 *
 * Conventions:
 * - Every table uses the `ustayosh_` prefix.
 * - Money is ALWAYS integer tiyin (100 tiyin = 1 UZS).
 * - Ratings are stored as integer tenths: 45 = 4.5.
 * - Commission is stored as basis points: 500 = 5%, 1000 = 10%.
 */

import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

/* -------------------------------------------------------------------------- */
/* Enums                                                                      */
/* -------------------------------------------------------------------------- */

export const listingTypeEnum = pgEnum("listing_type", ["ISH_BOR", "ALMASHUV"]);
export const listingStatusEnum = pgEnum("listing_status", [
  "DRAFT",
  "OPEN",
  "ASSIGNED",
  "COMPLETED",
  "CANCELLED",
]);
export const applicationStatusEnum = pgEnum("application_status", [
  "PENDING",
  "ACCEPTED",
  "REJECTED",
  "WITHDRAWN",
]);
export const orderStatusEnum = pgEnum("order_status", [
  "CREATED",
  "FUNDED",
  "IN_PROGRESS",
  "SUBMITTED",
  "COMPLETED",
  "DISPUTED",
  "CANCELLED",
  "REFUNDED",
]);
export const transactionProviderEnum = pgEnum("transaction_provider", [
  "MOCK",
  "PAYME",
  "CLICK",
  "UZUM",
]);
export const transactionKindEnum = pgEnum("transaction_kind", [
  "ESCROW_HOLD",
  "ESCROW_RELEASE",
  "REFUND",
  "PRO_SUBSCRIPTION",
]);
export const transactionStatusEnum = pgEnum("transaction_status", [
  "PENDING",
  "COMPLETED",
  "FAILED",
  "CANCELLED",
]);
export const regionEnum = pgEnum("region", [
  "TASHKENT",
  "SAMARKAND",
  "BUKHARA",
  "ANDIJAN",
  "FERGANA",
  "NAMANGAN",
  "KHOREZM",
  "NAVOIY",
  "KASHKADARYA",
  "SURKHANDARYA",
  "JIZZAKH",
  "SYRDARYA",
  "KARAKALPAKSTAN",
]);
export const userRoleEnum = pgEnum("user_role", ["USER", "ADMIN"]);

/* -------------------------------------------------------------------------- */
/* Auth tables                                                                */
/* -------------------------------------------------------------------------- */

export const user = pgTable(
  "ustayosh_user",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    emailVerified: timestamp("email_verified", { withTimezone: true }),
    image: text("image"),
    passwordHash: text("password_hash").notNull(),
    role: userRoleEnum("role").notNull().default("USER"),
    region: regionEnum("region"),
    bio: text("bio").notNull().default(""),
    isPro: boolean("is_pro").notNull().default(false),
    proExpiresAt: timestamp("pro_expires_at", { withTimezone: true }),
    ratingAvgX10: integer("rating_avg_x10").notNull().default(0),
    ratingCount: integer("rating_count").notNull().default(0),
    sessionVersion: integer("session_version").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ustayosh_user_region_idx").on(table.region),
    check("ustayosh_user_rating_range", sql`${table.ratingAvgX10} >= 0 AND ${table.ratingAvgX10} <= 50`),
    check("ustayosh_user_rating_count_non_negative", sql`${table.ratingCount} >= 0`),
  ],
);

export const account = pgTable(
  "ustayosh_account",
  {
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: text("type").notNull().default("oauth"),
    refreshToken: text("refresh_token"),
    accessToken: text("access_token"),
    expiresAt: integer("expires_at"),
    tokenType: text("token_type"),
    scope: text("scope"),
    idToken: text("id_token"),
    sessionState: text("session_state"),
  },
  (table) => [
    primaryKey({ columns: [table.provider, table.providerAccountId] }),
    index("ustayosh_account_user_idx").on(table.userId),
  ],
);

export const session = pgTable(
  "ustayosh_session",
  {
    sessionToken: text("session_token").primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    expires: timestamp("expires", { withTimezone: true }).notNull(),
  },
  (table) => [index("ustayosh_session_user_idx").on(table.userId)],
);

export const verificationToken = pgTable(
  "ustayosh_verification_token",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: timestamp("expires", { withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.identifier, table.token] })],
);

/* -------------------------------------------------------------------------- */
/* Marketplace tables                                                         */
/* -------------------------------------------------------------------------- */

export const listing = pgTable(
  "ustayosh_listing",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    authorId: uuid("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    type: listingTypeEnum("type").notNull(),
    title: text("title").notNull(),
    description: text("description").notNull(),
    category: text("category"),
    region: regionEnum("region").notNull(),
    status: listingStatusEnum("status").notNull().default("OPEN"),
    priceTiyin: integer("price_tiyin"),
    skillOffered: jsonb("skill_offered").$type<string[]>().default([]),
    skillWanted: jsonb("skill_wanted").$type<string[]>().default([]),
    mxikCode: text("mxik_code").notNull().default(""),
    vatRateBps: integer("vat_rate_bps").notNull().default(0),
    avgRatingTenths: integer("avg_rating_tenths").notNull().default(0),
    reviewCount: integer("review_count").notNull().default(0),
    viewCount: integer("view_count").notNull().default(0),
    hiddenByAdmin: boolean("hidden_by_admin").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ustayosh_listing_author_idx").on(table.authorId),
    index("ustayosh_listing_type_region_idx").on(table.type, table.region),
    index("ustayosh_listing_status_idx").on(table.status),
    check(
      "ustayosh_listing_price_by_type",
      sql`(${table.type} = 'ISH_BOR' AND ${table.priceTiyin} IS NOT NULL AND ${table.priceTiyin} > 0) OR (${table.type} = 'ALMASHUV' AND ${table.priceTiyin} IS NULL)`,
    ),
    check(
      "ustayosh_listing_vat_range",
      sql`${table.vatRateBps} >= 0 AND ${table.vatRateBps} <= 10000`,
    ),
  ],
);

export const application = pgTable(
  "ustayosh_application",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listing.id, { onDelete: "cascade" }),
    applicantId: uuid("applicant_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    message: text("message").notNull(),
    proposedPriceTiyin: integer("proposed_price_tiyin"),
    status: applicationStatusEnum("status").notNull().default("PENDING"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("ustayosh_application_listing_applicant_uq").on(
      table.listingId,
      table.applicantId,
    ),
    index("ustayosh_application_listing_idx").on(table.listingId),
    index("ustayosh_application_applicant_idx").on(table.applicantId),
    check(
      "ustayosh_application_price_positive",
      sql`${table.proposedPriceTiyin} IS NULL OR ${table.proposedPriceTiyin} > 0`,
    ),
  ],
);

export const order = pgTable(
  "ustayosh_order",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    listingId: uuid("listing_id")
      .notNull()
      .references(() => listing.id, { onDelete: "restrict" }),
    clientId: uuid("client_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    performerId: uuid("performer_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    applicationId: uuid("application_id").references(() => application.id, {
      onDelete: "set null",
    }),
    status: orderStatusEnum("status").notNull().default("CREATED"),
    amountTiyin: integer("amount_tiyin").notNull(),
    commissionBps: integer("commission_bps").notNull().default(500),
    commissionTiyin: integer("commission_tiyin").notNull(),
    performerPayoutTiyin: integer("performer_payout_tiyin").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (table) => [
    index("ustayosh_order_client_idx").on(table.clientId),
    index("ustayosh_order_performer_idx").on(table.performerId),
    index("ustayosh_order_listing_idx").on(table.listingId),
    // ALMASHUV (skill swap) orders carry amount 0; ISH_BOR orders are always > 0.
    check("ustayosh_order_amount_non_negative", sql`${table.amountTiyin} >= 0`),
    check(
      "ustayosh_order_commission_bps_range",
      sql`${table.commissionBps} >= 500 AND ${table.commissionBps} <= 1000`,
    ),
    check(
      "ustayosh_order_split_consistent",
      sql`${table.commissionTiyin} >= 0 AND ${table.performerPayoutTiyin} >= 0 AND ${table.commissionTiyin} + ${table.performerPayoutTiyin} = ${table.amountTiyin}`,
    ),
    check("ustayosh_order_parties_differ", sql`${table.clientId} <> ${table.performerId}`),
  ],
);

export const transaction = pgTable(
  "ustayosh_transaction",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id").references(() => order.id, { onDelete: "set null" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    provider: transactionProviderEnum("provider").notNull().default("MOCK"),
    kind: transactionKindEnum("kind").notNull(),
    status: transactionStatusEnum("status").notNull().default("PENDING"),
    amountTiyin: integer("amount_tiyin").notNull(),
    externalId: text("external_id"),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    meta: text("meta").notNull().default("{}"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ustayosh_transaction_order_idx").on(table.orderId),
    index("ustayosh_transaction_user_idx").on(table.userId),
    index("ustayosh_transaction_provider_external_idx").on(table.provider, table.externalId),
    check("ustayosh_transaction_amount_positive", sql`${table.amountTiyin} > 0`),
  ],
);

export const review = pgTable(
  "ustayosh_review",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => order.id, { onDelete: "cascade" }),
    authorId: uuid("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    targetUserId: uuid("target_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    comment: text("comment").notNull().default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("ustayosh_review_order_author_uq").on(table.orderId, table.authorId),
    index("ustayosh_review_target_idx").on(table.targetUserId),
    index("ustayosh_review_order_idx").on(table.orderId),
    check("ustayosh_review_rating_range", sql`${table.rating} >= 1 AND ${table.rating} <= 5`),
    check("ustayosh_review_not_self", sql`${table.authorId} <> ${table.targetUserId}`),
  ],
);

export const escrowEvent = pgTable(
  "ustayosh_escrow_event",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orderId: uuid("order_id")
      .notNull()
      .references(() => order.id, { onDelete: "cascade" }),
    eventType: text("event_type").notNull(),
    payload: text("payload").notNull().default("{}"),
    idempotencyKey: text("idempotency_key").notNull().unique(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ustayosh_escrow_event_order_idx").on(table.orderId),
    index("ustayosh_escrow_event_type_idx").on(table.eventType),
  ],
);

export const referral = pgTable(
  "ustayosh_referral",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    referrerId: uuid("referrer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    referredUserId: uuid("referred_user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    bonusTiyin: integer("bonus_tiyin").notNull().default(0),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ustayosh_referral_referrer_idx").on(table.referrerId),
    uniqueIndex("ustayosh_referral_referred_uq").on(table.referredUserId),
  ],
);

export const adminAuditLog = pgTable(
  "ustayosh_admin_audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    actorId: uuid("actor_id")
      .notNull()
      .references(() => user.id, { onDelete: "restrict" }),
    action: text("action").notNull(),
    targetType: text("target_type").notNull(),
    targetId: text("target_id").notNull(),
    meta: text("meta").notNull().default("{}"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("ustayosh_admin_audit_actor_idx").on(table.actorId),
    index("ustayosh_admin_audit_created_idx").on(table.createdAt),
  ],
);

/* -------------------------------------------------------------------------- */
/* Inferred row types                                                         */
/* -------------------------------------------------------------------------- */

export type UserRow = typeof user.$inferSelect;
export type ListingRow = typeof listing.$inferSelect;
export type ApplicationRow = typeof application.$inferSelect;
export type OrderRow = typeof order.$inferSelect;
export type TransactionRow = typeof transaction.$inferSelect;
export type ReviewRow = typeof review.$inferSelect;
export type EscrowEventRow = typeof escrowEvent.$inferSelect;
export type ReferralRow = typeof referral.$inferSelect;
export type AdminAuditLogRow = typeof adminAuditLog.$inferSelect;
