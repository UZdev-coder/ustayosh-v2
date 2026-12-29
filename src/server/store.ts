/*
 * src/server/store.ts - In-memory data store for UstaYosh.
 *
 * Implements the repository layer used by the service layer when no Postgres
 * database is configured, so the app runs (and builds) out of the box. The
 * Drizzle schema in ./db/schema.ts mirrors the same shapes for production.
 *
 * Guardrails enforced at the store level (defence in depth on top of services):
 * - unique (listingId, applicantId) on applications
 * - unique idempotency keys on transactions and escrow events
 * - unique (orderId, authorId) and (orderId, targetUserId) on reviews
 * - conditional status updates (expected status must match) to prevent races
 * - session revocation via incrementing sessionVersion
 */

import { DEFAULT_COMMISSION_BPS, calculateCommission } from "@/lib/money";
import type {
  AdminAuditLog,
  Application,
  ApplicationStatus,
  EscrowEvent,
  Listing,
  ListingStatus,
  ListingType,
  Order,
  OrderStatus,
  Referral,
  Region,
  Review,
  Transaction,
  User,
  UserRole,
} from "@/lib/types";
import { filterListings } from "@/lib/filters";
import { hashPassword } from "./security";

const randomId = (): string => globalThis.crypto.randomUUID();

export interface ListingFilter {
  type?: ListingType | "ALL";
  region?: Region;
  category?: string;
  q?: string;
  sort?: "newest" | "price_asc" | "price_desc" | "rating";
  includeAllStatuses?: boolean;
}

export interface OrderFilter {
  clientId?: string;
  performerId?: string;
  status?: OrderStatus;
}

/* -------------------------------------------------------------------------- */
/* Seed data                                                                  */
/* -------------------------------------------------------------------------- */

const DEMO_PASSWORD = "demo1234";

export interface SeedData {
  users: User[];
  listings: Listing[];
  applications: Application[];
  orders: Order[];
  transactions: Transaction[];
  reviews: Review[];
  escrowEvents: EscrowEvent[];
  referrals: Referral[];
  auditLogs: AdminAuditLog[];
}

export function buildSeedData(now: Date = new Date()): SeedData {
  const at = (days: number) => new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  const atHours = (hours: number) => new Date(now.getTime() - hours * 60 * 60 * 1000);
  const passwordHash = hashPassword(DEMO_PASSWORD);

  const mkUser = (
    id: string,
    name: string,
    email: string,
    region: Region,
    bio: string,
    image: string | null,
    isPro: boolean,
    ratingAvgX10: number,
    ratingCount: number,
    createdDaysAgo: number,
    role: UserRole = "USER",
  ): User => ({
    id,
    name,
    email,
    emailVerified: true,
    image,
    passwordHash,
    role,
    region,
    bio,
    isPro,
    proExpiresAt: isPro ? at(-20) : null,
    ratingAvgX10,
    ratingCount,
    sessionVersion: 0,
    createdAt: at(createdDaysAgo),
    updatedAt: at(createdDaysAgo),
  });

  const users: User[] = [
    mkUser(
      "user_1",
      "Jasur Akramov",
      "jasur@ustayosh.uz",
      "TASHKENT",
      "SMM strateg va kontent-reja muallifi. Kafe va shaxsiy brendlar bilan ishlayman.",
      "/photos/avatar-jasur.webp",
      true,
      48,
      24,
      180,
    ),
    mkUser(
      "user_2",
      "Malika Karimova",
      "malika@ustayosh.uz",
      "TASHKENT",
      "Python backend dasturchi va IELTS Speaking sherigi.",
      "/photos/avatar-malika.webp",
      false,
      49,
      17,
      160,
    ),
    mkUser(
      "user_3",
      "Dilshod Rahimov",
      "dilshod@ustayosh.uz",
      "SAMARKAND",
      "UI/UX dizayner. Figma, dizayn tizimlari va landing sahifalar.",
      "/photos/avatar-dilshod.webp",
      false,
      47,
      11,
      140,
    ),
    mkUser(
      "user_4",
      "Zilola Yusupova",
      "zilola@ustayosh.uz",
      "BUKHARA",
      "Video montaj va motion dizayn. Reels, Shorts va jingle.",
      "/photos/avatar-zilola.webp",
      true,
      50,
      9,
      110,
    ),
    mkUser(
      "user_5",
      "Sardor Toshmatov",
      "sardor@ustayosh.uz",
      "FERGANA",
      "Frontend dasturchi: React, Next.js, TypeScript.",
      "/photos/avatar-sardor.webp",
      false,
      46,
      6,
      90,
    ),
    mkUser(
      "user_6",
      "Nilufar Rasulova",
      "nilufar@ustayosh.uz",
      "NAMANGAN",
      "Tarjimon: ingliz, rus va o'zbek tillari. SMM matnlari ham yozaman.",
      "/photos/avatar-nilufar.webp",
      false,
      48,
      13,
      70,
    ),
    mkUser(
      "user_admin",
      "Dilnoza Karimova",
      "admin@ustayosh.uz",
      "TASHKENT",
      "Platforma administratori: e'lonlar, buyurtmalar va nizolarni nazorat qiladi.",
      null,
      false,
      0,
      0,
      220,
      "ADMIN",
    ),
  ];

  interface ListingSeed {
    id: string;
    authorId: string;
    type: ListingType;
    title: string;
    description: string;
    category: Listing["category"];
    region: Region;
    priceSom: number | null;
    offered?: string[];
    wanted?: string[];
    hours: number;
    status?: ListingStatus;
    avgRatingTenths?: number;
    reviewCount?: number;
    viewCount?: number;
    hiddenByAdmin?: boolean;
  }

  const seedViews: Record<string, number> = {
    listing_1: 42,
    listing_2: 18,
    listing_3: 27,
    listing_4: 12,
    listing_5: 9,
    listing_6: 7,
    listing_7: 15,
    listing_8: 21,
    listing_9: 6,
    listing_10: 33,
    listing_11: 11,
    listing_12: 4,
    listing_13: 19,
    listing_14: 8,
    listing_old_1: 58,
    listing_old_2: 14,
    listing_old_3: 22,
  };

  const listingSeeds: ListingSeed[] = [
    {
      id: "listing_1",
      authorId: "user_1",
      type: "ISH_BOR",
      title: "Kafe uchun 5 ta Instagram post matni",
      description:
        "Yangi ochilgan kafe uchun 5 ta post: sarlavha, qisqa tavsif va hashtaglar. Uslub jonli va samimiy bo'lsin. 1 soat ichida topshirilsin, brend nomi va ohang keyin beriladi.",
      category: "SMM",
      region: "TASHKENT",
      priceSom: 50_000,
      hours: 2,
    },
    {
      id: "listing_2",
      authorId: "user_3",
      type: "ISH_BOR",
      title: "Fintech startap uchun landing page dizayni",
      description:
        "Figma'da bitta landing sahifa: hero, imkoniyatlar, narxlar va CTA bloklari. Mobil va desktop ko'rinishlari kerak. Tayyor brend ranglari va matnlari beriladi.",
      category: "Dizayn",
      region: "SAMARKAND",
      priceSom: 450_000,
      hours: 5,
    },
    {
      id: "listing_3",
      authorId: "user_2",
      type: "ALMASHUV",
      title: "English speaking practice ↔ Python asoslari",
      description:
        "Har hafta 2 marta 45 daqiqalik ingliz tilida suhbat. Evaziga Python: o'zgaruvchilar, funksiyalar, kichik loyihalar va kod revyu. Boshlang'ich darajadan boshlaymiz.",
      category: "IT",
      region: "TASHKENT",
      priceSom: null,
      offered: ["Python asoslari", "Backend"],
      wanted: ["English speaking", "IELTS Speaking"],
      hours: 8,
    },
    {
      id: "listing_4",
      authorId: "user_4",
      type: "ISH_BOR",
      title: "YouTube Shorts uchun 3 ta video montaj",
      description:
        "5-7 daqiqalik xom materialdan 3 ta vertikal Shorts tayyorlash: kesim, ovoz effektlari va subtitr. Premiere Pro yoki CapCut'da ishlash mumkin.",
      category: "Video",
      region: "BUKHARA",
      priceSom: 180_000,
      hours: 11,
    },
    {
      id: "listing_5",
      authorId: "user_5",
      type: "ALMASHUV",
      title: "React asoslari ↔ Figma dizayn",
      description:
        "React va JavaScript bo'yicha amaliy mashg'ulotlar o'tkazaman: komponentlar, hook'lar, kichik ilova. Evaziga Figma'da dizayn tizimini va auto-layout'ni o'rganmoqchiman.",
      category: "IT",
      region: "FERGANA",
      priceSom: null,
      offered: ["React", "JavaScript"],
      wanted: ["Figma", "UI dizayn"],
      hours: 26,
    },
    {
      id: "listing_6",
      authorId: "user_6",
      type: "ISH_BOR",
      title: "Ingliz tilidan o'zbek tiliga 10 bet tarjima",
      description:
        "O'quv qo'llanma uchun 10 bet bosma matnni inglizchadan o'zbekchaga tarjima qilish. Terminlar ro'yxati beriladi. Muddat - 3 kun.",
      category: "Tarjima",
      region: "NAMANGAN",
      priceSom: 120_000,
      hours: 28,
    },
    {
      id: "listing_7",
      authorId: "user_1",
      type: "ISH_BOR",
      title: "Telegram kanal uchun 7 kunlik kontent-reja",
      description:
        "Shaxsiy brend kanali uchun 7 kunlik post rejasi: mavzu, format va birinchi abzatslar. Admin panelda joylashtirishga tayyor ko'rinishda.",
      category: "SMM",
      region: "TASHKENT",
      priceSom: 90_000,
      hours: 32,
    },
    {
      id: "listing_8",
      authorId: "user_3",
      type: "ALMASHUV",
      title: "UI/UX portfolio revyu ↔ English speaking",
      description:
        "Portfolio'dagi 3 ta loyihani UX mantiqi, vizual ierarxiya va taqdimot bo'yicha ko'rib chiqaman. Evaziga har hafta ingliz tilida suhbat va CV revyu olaman.",
      category: "Dizayn",
      region: "SAMARKAND",
      priceSom: null,
      offered: ["UI/UX revyu", "Figma"],
      wanted: ["English speaking", "CV revyu"],
      hours: 50,
    },
    {
      id: "listing_9",
      authorId: "user_4",
      type: "ISH_BOR",
      title: "15 soniyalik audio jingle montaj",
      description:
        "Brend uchun 15 soniyalik jingle: ovozni tozalash, ritmga moslash va 2 variantli mix. Xom ovoz yozuvlari beriladi.",
      category: "Video",
      region: "TASHKENT",
      priceSom: 75_000,
      hours: 54,
    },
    {
      id: "listing_10",
      authorId: "user_5",
      type: "ISH_BOR",
      title: "Next.js saytga 3 ta yangi sahifa",
      description:
        "Mavjud Next.js 15 (App Router) loyihasiga narxlar, FAQ va aloqa sahifalarini qo'shish. Tailwind CSS va tayyor dizayn tokenlari bor. Mobil moslashuv majburiy.",
      category: "IT",
      region: "TASHKENT",
      priceSom: 600_000,
      hours: 56,
    },
    {
      id: "listing_11",
      authorId: "user_2",
      type: "ALMASHUV",
      title: "IELTS Speaking mock ↔ Dizayn asoslari",
      description:
        "IELTS Speaking bo'limidan haftalik mock imtihon va fikr-mulohaza. Evaziga Figma'da boshlang'ich dizayn ko'nikmalarini o'rgataman.",
      category: "Tarjima",
      region: "TASHKENT",
      priceSom: null,
      offered: ["IELTS Speaking", "English"],
      wanted: ["Dizayn asoslari", "Figma"],
      hours: 72,
    },
    {
      id: "listing_12",
      authorId: "user_6",
      type: "ALMASHUV",
      title: "Rus tili suhbati ↔ SMM asoslari",
      description:
        "Rus tilida jonli suhbat va talaffuz mashqlari. Evaziga SMM asoslari: kontent-reja, matn yozish va oddiy analitika.",
      category: "Tarjima",
      region: "ANDIJAN",
      priceSom: null,
      offered: ["Rus tili", "Tarjima"],
      wanted: ["SMM", "Kontent-reja"],
      hours: 76,
    },
    {
      id: "listing_13",
      authorId: "user_3",
      type: "ISH_BOR",
      title: "Yangi brend uchun logo va uslub yo'riqnomasi",
      description:
        "3 ta logo varianti, ranglar palitrasi va shrift juftligi bilan qisqa brend uslubi yo'riqnomasi. 2 bosqichli tuzatish kiradi.",
      category: "Dizayn",
      region: "TASHKENT",
      priceSom: 320_000,
      hours: 96,
    },
    {
      id: "listing_14",
      authorId: "user_4",
      type: "ISH_BOR",
      title: "Reels uchun subtitr va matn joylashuvi",
      description:
        "8 ta Reels videosiga o'zbekcha subtitr va matn joylashuvi (montaj asbobida qo'llash uchun tayyor). 2 kun muddat.",
      category: "Video",
      region: "TASHKENT",
      priceSom: 60_000,
      hours: 120,
    },
    {
      id: "listing_old_1",
      authorId: "user_1",
      type: "ISH_BOR",
      title: "Kafe brendi uchun menyu dizayni",
      description:
        "Yangi kafe uchun 2 sahifali menyu: print va QR versiyalari. Brend ranglari va shriftlar tayyor.",
      category: "Dizayn",
      region: "TASHKENT",
      priceSom: 200_000,
      hours: 18 * 24,
      status: "COMPLETED",
      avgRatingTenths: 50,
      reviewCount: 1,
    },
    {
      id: "listing_old_2",
      authorId: "user_2",
      type: "ISH_BOR",
      title: "Telegram kanal uchun 10 ta post matni",
      description:
        "IT ta'lim kanali uchun 10 ta post: sarlavha, matn va CTA. Uslub sodda va tushunarli bo'lsin.",
      category: "SMM",
      region: "TASHKENT",
      priceSom: 50_000,
      hours: 3 * 24,
      status: "ASSIGNED",
    },
    {
      id: "listing_old_3",
      authorId: "user_1",
      type: "ISH_BOR",
      title: "Mahsulot uchun 30 soniyalik promo-rolik",
      description:
        "Yangi mahsulot uchun 30 soniyalik vertikal promo-rolik: kesim, rang korreksiyasi va subtitr.",
      category: "Video",
      region: "TASHKENT",
      priceSom: 80_000,
      hours: 4 * 24,
      status: "ASSIGNED",
    },
  ];

  const listings: Listing[] = listingSeeds.map((seed) => {
    const createdAt =
      seed.hours >= 48 ? at(Math.round(seed.hours / 24)) : atHours(seed.hours);
    return {
      id: seed.id,
      authorId: seed.authorId,
      type: seed.type,
      title: seed.title,
      description: seed.description,
      category: seed.category,
      region: seed.region,
      status: seed.status ?? "OPEN",
      priceTiyin: seed.priceSom === null ? null : seed.priceSom * 100,
      skillOffered: seed.type === "ALMASHUV" ? (seed.offered ?? []) : null,
      skillWanted: seed.type === "ALMASHUV" ? (seed.wanted ?? []) : null,
      mxikCode: "",
      vatRateBps: 0,
      avgRatingTenths: seed.avgRatingTenths ?? 0,
      reviewCount: seed.reviewCount ?? 0,
      viewCount: seed.viewCount ?? seedViews[seed.id] ?? 0,
      hiddenByAdmin: seed.hiddenByAdmin ?? false,
      createdAt,
      updatedAt: createdAt,
    };
  });

  const applications: Application[] = [
    {
      id: "app_1",
      listingId: "listing_2",
      applicantId: "user_2",
      message:
        "Figma'da landing sahifa tayyorlash tajribam bor, portfelimdagi 2 loyihani ko'rsata olaman. Muddat - 3 kun.",
      proposedPriceTiyin: 42_000_000,
      status: "PENDING",
      createdAt: atHours(3),
    },
    {
      id: "app_2",
      listingId: "listing_1",
      applicantId: "user_6",
      message:
        "SMM matnlari bo'yicha 1 yillik tajribam bor. Kafe uslubida 5 ta tayyor variantni 40 daqiqada topshiraman.",
      proposedPriceTiyin: null,
      status: "PENDING",
      createdAt: atHours(1),
    },
    {
      id: "app_3",
      listingId: "listing_4",
      applicantId: "user_5",
      message:
        "CapCut va Premiere'da montaj qilaman, shorts formatida ishlaganman. Bugun boshlashim mumkin.",
      proposedPriceTiyin: 17_000_000,
      status: "PENDING",
      createdAt: atHours(6),
    },
    {
      id: "app_4",
      listingId: "listing_6",
      applicantId: "user_1",
      message:
        "Ingliz-o'zbek tarjima bilan 3 yildan beri shug'ullanishaman, terminlar bilan ishlash tajribam bor.",
      proposedPriceTiyin: null,
      status: "PENDING",
      createdAt: atHours(20),
    },
    {
      id: "app_5",
      listingId: "listing_1",
      applicantId: "user_4",
      message:
        "Kafe va restoran uchun bir nechta post seriyalarini tayyorlaganman. 5 ta matnni 1 soatda topshiraman.",
      proposedPriceTiyin: null,
      status: "PENDING",
      createdAt: atHours(5),
    },
    {
      id: "app_old_1",
      listingId: "listing_old_1",
      applicantId: "user_3",
      message: "Menyu dizayni bo'yicha 4 ta shunga o'xshash loyiham bor, bugun boshlay olaman.",
      proposedPriceTiyin: 20_000_000,
      status: "ACCEPTED",
      createdAt: at(15),
    },
    {
      id: "app_old_2",
      listingId: "listing_old_2",
      applicantId: "user_1",
      message: "Kanal ohangini tez tushunaman, 10 ta postni 2 kunda topshiraman.",
      proposedPriceTiyin: null,
      status: "ACCEPTED",
      createdAt: at(3),
    },
    {
      id: "app_old_3",
      listingId: "listing_old_3",
      applicantId: "user_4",
      message: "Promo-roliklar bo'yicha portfelim bor, 2 kunda tayyor bo'ladi.",
      proposedPriceTiyin: 8_000_000,
      status: "ACCEPTED",
      createdAt: at(4),
    },
  ];

  const mkOrder = (
    id: string,
    listingId: string,
    clientId: string,
    performerId: string,
    applicationId: string,
    status: OrderStatus,
    amountTiyin: number,
    createdDaysAgo: number,
    completedDaysAgo: number | null,
  ): Order => {
    const commissionTiyin = calculateCommission(amountTiyin, DEFAULT_COMMISSION_BPS);
    const createdAt = at(createdDaysAgo);
    return {
      id,
      listingId,
      clientId,
      performerId,
      applicationId,
      status,
      amountTiyin,
      commissionBps: DEFAULT_COMMISSION_BPS,
      commissionTiyin,
      performerPayoutTiyin: amountTiyin - commissionTiyin,
      createdAt,
      updatedAt: completedDaysAgo === null ? createdAt : at(completedDaysAgo),
      completedAt: completedDaysAgo === null ? null : at(completedDaysAgo),
    };
  };

  const orders: Order[] = [
    mkOrder(
      "order_old_1",
      "listing_old_1",
      "user_1",
      "user_3",
      "app_old_1",
      "COMPLETED",
      20_000_000,
      14,
      12,
    ),
    mkOrder(
      "order_old_2",
      "listing_old_2",
      "user_2",
      "user_1",
      "app_old_2",
      "IN_PROGRESS",
      5_000_000,
      2,
      null,
    ),
    mkOrder(
      "order_old_3",
      "listing_old_3",
      "user_1",
      "user_4",
      "app_old_3",
      "SUBMITTED",
      8_000_000,
      3,
      null,
    ),
  ];

  const transactions: Transaction[] = [
    {
      id: "txn_1",
      orderId: "order_old_1",
      userId: "user_1",
      provider: "MOCK",
      kind: "ESCROW_HOLD",
      status: "COMPLETED",
      amountTiyin: 20_000_000,
      externalId: "mock_hold_order_old_1",
      idempotencyKey: "seed:order_old_1:hold",
      meta: JSON.stringify({ commissionBps: 500 }),
      createdAt: at(14),
    },
    {
      id: "txn_2",
      orderId: "order_old_1",
      userId: "user_3",
      provider: "MOCK",
      kind: "ESCROW_RELEASE",
      status: "COMPLETED",
      amountTiyin: 19_000_000,
      externalId: "mock_release_order_old_1",
      idempotencyKey: "seed:order_old_1:release",
      meta: JSON.stringify({ commissionTiyin: 1_000_000 }),
      createdAt: at(12),
    },
    {
      id: "txn_3",
      orderId: "order_old_2",
      userId: "user_2",
      provider: "MOCK",
      kind: "ESCROW_HOLD",
      status: "COMPLETED",
      amountTiyin: 5_000_000,
      externalId: "mock_hold_order_old_2",
      idempotencyKey: "seed:order_old_2:hold",
      meta: JSON.stringify({ commissionBps: 500 }),
      createdAt: at(2),
    },
    {
      id: "txn_4",
      orderId: "order_old_3",
      userId: "user_1",
      provider: "MOCK",
      kind: "ESCROW_HOLD",
      status: "COMPLETED",
      amountTiyin: 8_000_000,
      externalId: "mock_hold_order_old_3",
      idempotencyKey: "seed:order_old_3:hold",
      meta: JSON.stringify({ commissionBps: 500 }),
      createdAt: at(3),
    },
  ];

  const reviews: Review[] = [
    {
      id: "review_old_1",
      orderId: "order_old_1",
      authorId: "user_1",
      targetUserId: "user_3",
      rating: 5,
      comment:
        "Dizayn kutilganidan ham chiroyli chiqdi. Muddatga rioya qildi, tuzatishlarni tez kiritdi.",
      createdAt: at(12),
    },
    {
      id: "review_old_2",
      orderId: "order_old_1",
      authorId: "user_3",
      targetUserId: "user_1",
      rating: 5,
      comment:
        "Talablar aniq edi, to'lov escrow'da ushlanganidan xotirjam ishladim. Yana hamkorlik qilamiz.",
      createdAt: at(12),
    },
  ];

  const escrowEvents: EscrowEvent[] = [
    {
      id: "evt_1",
      orderId: "order_old_1",
      eventType: "ORDER_FUNDED",
      payload: JSON.stringify({ amountTiyin: 20_000_000 }),
      idempotencyKey: "seed:order_old_1:funded",
      createdAt: at(14),
    },
    {
      id: "evt_2",
      orderId: "order_old_1",
      eventType: "ORDER_COMPLETED",
      payload: JSON.stringify({ payoutTiyin: 19_000_000, commissionTiyin: 1_000_000 }),
      idempotencyKey: "seed:order_old_1:completed",
      createdAt: at(12),
    },
    {
      id: "evt_3",
      orderId: "order_old_2",
      eventType: "ORDER_FUNDED",
      payload: JSON.stringify({ amountTiyin: 5_000_000 }),
      idempotencyKey: "seed:order_old_2:funded",
      createdAt: at(2),
    },
    {
      id: "evt_4",
      orderId: "order_old_3",
      eventType: "ORDER_FUNDED",
      payload: JSON.stringify({ amountTiyin: 8_000_000 }),
      idempotencyKey: "seed:order_old_3:funded",
      createdAt: at(3),
    },
    {
      id: "evt_5",
      orderId: "order_old_3",
      eventType: "WORK_SUBMITTED",
      payload: JSON.stringify({ note: "Promo-rolik tayyor, havola yuborildi." }),
      idempotencyKey: "seed:order_old_3:submitted",
      createdAt: atHours(10),
    },
  ];

  const referrals: Referral[] = [
    {
      id: "ref_1",
      referrerId: "user_1",
      referredUserId: "user_5",
      bonusTiyin: 0,
      createdAt: at(80),
    },
  ];

  const auditLogs: AdminAuditLog[] = [];

  return {
    users,
    listings,
    applications,
    orders,
    transactions,
    reviews,
    escrowEvents,
    referrals,
    auditLogs,
  };
}

/* -------------------------------------------------------------------------- */
/* Store                                                                      */
/* -------------------------------------------------------------------------- */

export class MemoryStore {
  private users = new Map<string, User>();
  private listings = new Map<string, Listing>();
  private applications = new Map<string, Application>();
  private orders = new Map<string, Order>();
  private transactions = new Map<string, Transaction>();
  private reviews = new Map<string, Review>();
  private escrowEvents = new Map<string, EscrowEvent>();
  private referrals = new Map<string, Referral>();
  private auditLogs = new Map<string, AdminAuditLog>();

  constructor(seed: SeedData = buildSeedData()) {
    for (const u of seed.users) this.users.set(u.id, u);
    for (const l of seed.listings) this.listings.set(l.id, l);
    for (const a of seed.applications) this.applications.set(a.id, a);
    for (const o of seed.orders) this.orders.set(o.id, o);
    for (const t of seed.transactions) this.transactions.set(t.id, t);
    for (const r of seed.reviews) this.reviews.set(r.id, r);
    for (const e of seed.escrowEvents) this.escrowEvents.set(e.id, e);
    for (const r of seed.referrals) this.referrals.set(r.id, r);
    for (const log of seed.auditLogs) this.auditLogs.set(log.id, log);
  }

  /* ------------------------------ Users ------------------------------ */

  listUsers(): User[] {
    return [...this.users.values()].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );
  }

  findUserById(id: string): User | null {
    return this.users.get(id) ?? null;
  }

  findUserByEmail(email: string): User | null {
    const normalized = email.trim().toLowerCase();
    return [...this.users.values()].find((u) => u.email.toLowerCase() === normalized) ?? null;
  }

  createUser(input: Omit<User, "id" | "createdAt" | "updatedAt">): User {
    const email = input.email.trim().toLowerCase();
    if (this.findUserByEmail(email)) throw new Error("Email already registered");
    const now = new Date();
    const user: User = { ...input, email, id: `user_${randomId()}`, createdAt: now, updatedAt: now };
    this.users.set(user.id, user);
    return user;
  }

  updateUser(id: string, patch: Partial<Omit<User, "id" | "createdAt" | "email">>): User | null {
    const user = this.users.get(id);
    if (!user) return null;
    const updated: User = { ...user, ...patch, updatedAt: new Date() };
    this.users.set(id, updated);
    return updated;
  }

  incrementSessionVersion(id: string): number | null {
    const user = this.users.get(id);
    if (!user) return null;
    const updated: User = {
      ...user,
      sessionVersion: user.sessionVersion + 1,
      updatedAt: new Date(),
    };
    this.users.set(id, updated);
    return updated.sessionVersion;
  }

  /* ----------------------------- Listings ---------------------------- */

  listListings(filter: ListingFilter = {}): Listing[] {
    const base = [...this.listings.values()].map((l) => ({
      ...l,
      authorName: this.users.get(l.authorId)?.name,
    }));
    if (filter.includeAllStatuses) {
      let items = base;
      if (filter.type && filter.type !== "ALL") items = items.filter((l) => l.type === filter.type);
      if (filter.region) items = items.filter((l) => l.region === filter.region);
      if (filter.category && filter.category !== "ALL")
        items = items.filter((l) => l.category === filter.category);
      return items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    }
    const filtered = filterListings(base, {
      type: filter.type ?? "ALL",
      region: filter.region,
      category: (filter.category as Listing["category"] | "ALL" | undefined) ?? "ALL",
      q: filter.q ?? "",
      sort: filter.sort ?? "newest",
    });
    return filtered.map(({ authorName: _authorName, ...listing }) => listing);
  }

  getListing(id: string): Listing | null {
    return this.listings.get(id) ?? null;
  }

  incrementListingView(id: string): Listing | null {
    const listing = this.listings.get(id);
    if (!listing) return null;
    const updated: Listing = { ...listing, viewCount: listing.viewCount + 1 };
    this.listings.set(id, updated);
    return updated;
  }

  listListingsByAuthor(authorId: string): Listing[] {
    return [...this.listings.values()]
      .filter((l) => l.authorId === authorId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  createListing(input: Omit<Listing, "id" | "createdAt" | "updatedAt">): Listing {
    const now = new Date();
    const listing: Listing = { ...input, id: `listing_${randomId()}`, createdAt: now, updatedAt: now };
    this.listings.set(listing.id, listing);
    return listing;
  }

  updateListing(
    id: string,
    patch: Partial<Omit<Listing, "id" | "authorId" | "createdAt">>,
    expected?: ListingStatus | ListingStatus[],
  ): Listing | null {
    const listing = this.listings.get(id);
    if (!listing) return null;
    if (expected) {
      const allowed = Array.isArray(expected) ? expected : [expected];
      if (!allowed.includes(listing.status)) return null;
    }
    const updated: Listing = { ...listing, ...patch, updatedAt: new Date() };
    this.listings.set(id, updated);
    return updated;
  }

  /* --------------------------- Applications -------------------------- */

  listApplicationsForListing(listingId: string): Application[] {
    return [...this.applications.values()]
      .filter((a) => a.listingId === listingId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  listApplicationsByApplicant(applicantId: string): Application[] {
    return [...this.applications.values()]
      .filter((a) => a.applicantId === applicantId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  getApplication(id: string): Application | null {
    return this.applications.get(id) ?? null;
  }

  findApplication(listingId: string, applicantId: string): Application | null {
    return (
      [...this.applications.values()].find(
        (a) => a.listingId === listingId && a.applicantId === applicantId,
      ) ?? null
    );
  }

  createApplication(input: Omit<Application, "id" | "createdAt">): Application {
    const listing = this.listings.get(input.listingId);
    if (!listing) throw new Error("Listing not found");
    if (input.applicantId === listing.authorId) {
      throw new Error("Owner cannot apply to own listing");
    }
    if (this.findApplication(input.listingId, input.applicantId)) {
      throw new Error("Already applied to this listing");
    }
    const application: Application = { ...input, id: `app_${randomId()}`, createdAt: new Date() };
    this.applications.set(application.id, application);
    return application;
  }

  updateApplicationStatus(
    id: string,
    status: ApplicationStatus,
    expected?: ApplicationStatus | ApplicationStatus[],
  ): Application | null {
    const application = this.applications.get(id);
    if (!application) return null;
    if (expected) {
      const allowed = Array.isArray(expected) ? expected : [expected];
      if (!allowed.includes(application.status)) return null;
    }
    const updated: Application = { ...application, status };
    this.applications.set(id, updated);
    return updated;
  }

  /* ------------------------------ Orders ----------------------------- */

  listOrders(filter: OrderFilter = {}): Order[] {
    let items = [...this.orders.values()];
    if (filter.clientId) items = items.filter((o) => o.clientId === filter.clientId);
    if (filter.performerId) items = items.filter((o) => o.performerId === filter.performerId);
    if (filter.status) items = items.filter((o) => o.status === filter.status);
    return items.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  getOrder(id: string): Order | null {
    return this.orders.get(id) ?? null;
  }

  createOrder(input: Omit<Order, "id" | "createdAt" | "updatedAt" | "completedAt">): Order {
    if (input.clientId === input.performerId) {
      throw new Error("Client and performer must be different users");
    }
    const now = new Date();
    const order: Order = {
      ...input,
      id: `order_${randomId()}`,
      createdAt: now,
      updatedAt: now,
      completedAt: null,
    };
    this.orders.set(order.id, order);
    return order;
  }

  updateOrder(
    id: string,
    patch: Partial<Omit<Order, "id" | "createdAt" | "listingId" | "clientId" | "performerId">>,
    expected?: OrderStatus | OrderStatus[],
  ): Order | null {
    const order = this.orders.get(id);
    if (!order) return null;
    if (expected) {
      const allowed = Array.isArray(expected) ? expected : [expected];
      if (!allowed.includes(order.status)) return null;
    }
    const updated: Order = { ...order, ...patch, updatedAt: new Date() };
    this.orders.set(id, updated);
    return updated;
  }

  /* --------------------------- Transactions -------------------------- */

  findTransactionByIdempotencyKey(key: string): Transaction | null {
    return [...this.transactions.values()].find((t) => t.idempotencyKey === key) ?? null;
  }

  listTransactionsByOrder(orderId: string): Transaction[] {
    return [...this.transactions.values()]
      .filter((t) => t.orderId === orderId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  listTransactionsByUser(userId: string): Transaction[] {
    return [...this.transactions.values()]
      .filter((t) => t.userId === userId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  listAllTransactions(): Transaction[] {
    return [...this.transactions.values()];
  }

  createTransaction(input: Omit<Transaction, "id" | "createdAt">): Transaction {
    if (this.findTransactionByIdempotencyKey(input.idempotencyKey)) {
      throw new Error("Duplicate idempotency key");
    }
    const transaction: Transaction = { ...input, id: `txn_${randomId()}`, createdAt: new Date() };
    this.transactions.set(transaction.id, transaction);
    return transaction;
  }

  /* ------------------------------ Reviews ---------------------------- */

  listReviewsForTarget(targetUserId: string): Review[] {
    return [...this.reviews.values()]
      .filter((r) => r.targetUserId === targetUserId)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  }

  listReviewsByOrder(orderId: string): Review[] {
    return [...this.reviews.values()].filter((r) => r.orderId === orderId);
  }

  getReview(orderId: string, authorId: string): Review | null {
    return (
      [...this.reviews.values()].find(
        (r) => r.orderId === orderId && r.authorId === authorId,
      ) ?? null
    );
  }

  createReview(input: Omit<Review, "id" | "createdAt">): Review {
    if (input.authorId === input.targetUserId) throw new Error("Cannot review yourself");
    if (this.getReview(input.orderId, input.authorId)) {
      throw new Error("Review already exists for this order");
    }
    const review: Review = { ...input, id: `review_${randomId()}`, createdAt: new Date() };
    this.reviews.set(review.id, review);
    return review;
  }

  /* --------------------------- Escrow events ------------------------- */

  listEscrowEventsForOrder(orderId: string): EscrowEvent[] {
    return [...this.escrowEvents.values()]
      .filter((e) => e.orderId === orderId)
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  }

  findEscrowEventByIdempotencyKey(key: string): EscrowEvent | null {
    return [...this.escrowEvents.values()].find((e) => e.idempotencyKey === key) ?? null;
  }

  createEscrowEvent(input: Omit<EscrowEvent, "id" | "createdAt">): EscrowEvent {
    const existing = this.findEscrowEventByIdempotencyKey(input.idempotencyKey);
    if (existing) throw new Error("Duplicate escrow event idempotency key");
    const event: EscrowEvent = { ...input, id: `evt_${randomId()}`, createdAt: new Date() };
    this.escrowEvents.set(event.id, event);
    return event;
  }

  /* ----------------------------- Referrals --------------------------- */

  createReferral(input: Omit<Referral, "id" | "createdAt">): Referral {
    const referral: Referral = { ...input, id: `ref_${randomId()}`, createdAt: new Date() };
    this.referrals.set(referral.id, referral);
    return referral;
  }

  /* ----------------------------- Admin audit -------------------------- */

  listAuditLogs(): AdminAuditLog[] {
    return [...this.auditLogs.values()].sort(
      (a, b) => b.createdAt.getTime() - a.createdAt.getTime(),
    );
  }

  createAuditLog(input: Omit<AdminAuditLog, "id" | "createdAt">): AdminAuditLog {
    const log: AdminAuditLog = {
      ...input,
      id: `audit_${randomId()}`,
      createdAt: new Date(),
    };
    this.auditLogs.set(log.id, log);
    return log;
  }

  /* ---------------------------- Aggregates --------------------------- */

  stats(): { openListings: number; completedOrders: number; members: number } {
    return {
      openListings: [...this.listings.values()].filter((l) => l.status === "OPEN").length,
      completedOrders: [...this.orders.values()].filter((o) => o.status === "COMPLETED").length,
      members: this.users.size,
    };
  }
}

/* -------------------------------------------------------------------------- */
/* Process-wide singleton (survives HMR in dev)                               */
/* -------------------------------------------------------------------------- */

const globalStore = globalThis as unknown as { __ustayoshStore?: MemoryStore };

export function getStore(): MemoryStore {
  if (!globalStore.__ustayoshStore) {
    globalStore.__ustayoshStore = new MemoryStore();
  }
  return globalStore.__ustayoshStore;
}

export function resetStoreForTests(): MemoryStore {
  globalStore.__ustayoshStore = new MemoryStore();
  return globalStore.__ustayoshStore;
}

export { DEMO_PASSWORD };
