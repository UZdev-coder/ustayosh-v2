import { beforeEach, describe, expect, it } from "vitest";
import {
  applyToListing,
  acceptApplication,
  rejectApplication,
  withdrawApplication,
} from "@/server/services/applications";
import {
  loginUser,
  registerUser,
  resolveSessionUser,
  revokeSessions,
} from "@/server/services/auth";
import {
  adminRefundOrder,
  adminReleaseOrder,
  adminSetListingHidden,
  adminSetUserPro,
  adminSetUserRole,
  getAdminOverview,
} from "@/server/services/admin";
import {
  confirmRelease,
  openDispute,
  refundOrder,
  submitWork,
} from "@/server/services/escrow";
import {
  createListing,
  getListingDetail,
  listFeed,
  trackListingView,
} from "@/server/services/listings";
import {
  handleClickRequest,
  handlePaymeRequest,
  handleTelegramUpdate,
} from "@/server/services/payments";
import { getProfile, hasActivePro, upgradeToPro } from "@/server/services/profile";
import { createReview } from "@/server/services/reviews";
import { signSessionToken, verifyPassword, hashPassword } from "@/server/security";
import { MemoryStore } from "@/server/store";
import { AppError } from "@/server/errors";
import type { CreateListingInput, Listing } from "@/lib/types";

function makeUser(store: MemoryStore, name: string, email: string): string {
  const user = store.createUser({
    name,
    email,
    emailVerified: true,
    image: null,
    passwordHash: hashPassword("demo1234"),
    role: "USER",
    region: "TASHKENT",
    bio: "",
    isPro: false,
    proExpiresAt: null,
    ratingAvgX10: 0,
    ratingCount: 0,
    sessionVersion: 0,
  });
  return user.id;
}

function makeJob(store: MemoryStore, authorId: string, priceTiyin = 5_000_000): Listing {
  const input: CreateListingInput = {
    type: "ISH_BOR",
    title: "Kafe uchun post matni",
    description: "Besh ta Instagram post uchun matn yozib berish kerak",
    category: "SMM",
    region: "TASHKENT",
    priceTiyin,
  };
  const dto = createListing(authorId, input, store);
  return store.getListing(dto.id)!;
}

function makeSwap(store: MemoryStore, authorId: string): Listing {
  const input: CreateListingInput = {
    type: "ALMASHUV",
    title: "English ↔ Python almashuv",
    description: "Ingliz tili evaziga Python asoslarini o'rgataman",
    category: "IT",
    region: "TASHKENT",
    skillOffered: ["Python"],
    skillWanted: ["English"],
  };
  const dto = createListing(authorId, input, store);
  return store.getListing(dto.id)!;
}

function expectAppError(fn: () => unknown, code: AppError["code"]): void {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(AppError);
    expect((error as AppError).code).toBe(code);
    return;
  }
  throw new Error(`Expected AppError ${code}`);
}

let store: MemoryStore;

beforeEach(() => {
  store = new MemoryStore();
});

describe("applications & escrow creation", () => {
  it("owner cannot apply to own listing; duplicate apply is rejected", () => {
    const owner = makeUser(store, "Owner", "owner@test.uz");
    const worker = makeUser(store, "Worker", "worker@test.uz");
    const listing = makeJob(store, owner);

    expectAppError(() => applyToListing(owner, listing.id, { message: "Men bajaraman" }, store), "FORBIDDEN");
    applyToListing(worker, listing.id, { message: "Men bajaraman" }, store);
    expectAppError(() => applyToListing(worker, listing.id, { message: "Yana bir marta" }, store), "CONFLICT");
  });

  it("only applicant can withdraw; only owner can reject", () => {
    const owner = makeUser(store, "Owner", "o@test.uz");
    const worker = makeUser(store, "Worker", "w@test.uz");
    const other = makeUser(store, "Other", "x@test.uz");
    const listing = makeJob(store, owner);
    const app = applyToListing(worker, listing.id, { message: "Tayyorman" }, store);

    expectAppError(() => withdrawApplication(other, app.id, store), "FORBIDDEN");
    expectAppError(() => rejectApplication(worker, app.id, store), "FORBIDDEN");
    expect(withdrawApplication(worker, app.id, store).status).toBe("WITHDRAWN");
  });

  it("accepting creates a FUNDED order with 5% commission, escrow hold and rejects other applications", () => {
    const owner = makeUser(store, "Owner", "owner@test.uz");
    const worker1 = makeUser(store, "Worker 1", "w1@test.uz");
    const worker2 = makeUser(store, "Worker 2", "w2@test.uz");
    const listing = makeJob(store, owner, 5_000_000);

    const app1 = applyToListing(worker1, listing.id, { message: "Birinchi ariza" }, store);
    const app2 = applyToListing(worker2, listing.id, { message: "Ikkinchi ariza" }, store);

    const order = acceptApplication(owner, app1.id, store);
    expect(order.status).toBe("FUNDED");
    expect(order.amountTiyin).toBe(5_000_000);
    expect(order.commissionBps).toBe(500);
    expect(order.commissionTiyin).toBe(250_000);
    expect(order.performerPayoutTiyin).toBe(4_750_000);

    expect(store.getApplication(app1.id)?.status).toBe("ACCEPTED");
    expect(store.getApplication(app2.id)?.status).toBe("REJECTED");
    expect(store.getListing(listing.id)?.status).toBe("ASSIGNED");

    const txns = store.listTransactionsByOrder(order.id);
    expect(txns).toHaveLength(1);
    expect(txns[0]).toMatchObject({
      kind: "ESCROW_HOLD",
      status: "COMPLETED",
      amountTiyin: 5_000_000,
      userId: owner,
    });

    const events = store.listEscrowEventsForOrder(order.id).map((e) => e.eventType);
    expect(events).toEqual(["ORDER_ACCEPTED", "ORDER_FUNDED"]);

    // Idempotent replay returns the same order and writes nothing new.
    const replay = acceptApplication(owner, app1.id, store);
    expect(replay.id).toBe(order.id);
    expect(store.listTransactionsByOrder(order.id)).toHaveLength(1);
    expect(store.listEscrowEventsForOrder(order.id)).toHaveLength(2);
  });

  it("uses the proposed price when provided by the applicant", () => {
    const owner = makeUser(store, "Owner", "owner@test.uz");
    const worker = makeUser(store, "Worker", "worker@test.uz");
    const listing = makeJob(store, owner, 5_000_000);
    const app = applyToListing(
      worker,
      listing.id,
      { message: "Chegirma bilan qilaman", proposedPriceTiyin: 4_000_000 },
      store,
    );
    const order = acceptApplication(owner, app.id, store);
    expect(order.amountTiyin).toBe(4_000_000);
    expect(order.commissionTiyin).toBe(200_000);
    expect(order.performerPayoutTiyin).toBe(3_800_000);
  });

  it("ALMASHUV acceptance creates a zero-amount IN_PROGRESS order without money movement", () => {
    const owner = makeUser(store, "Owner", "owner@test.uz");
    const worker = makeUser(store, "Worker", "worker@test.uz");
    const listing = makeSwap(store, owner);
    const app = applyToListing(worker, listing.id, { message: "Almashamiz" }, store);

    const order = acceptApplication(owner, app.id, store);
    expect(order.status).toBe("IN_PROGRESS");
    expect(order.amountTiyin).toBe(0);
    expect(order.commissionTiyin).toBe(0);
    expect(order.performerPayoutTiyin).toBe(0);
    expect(store.listTransactionsByOrder(order.id)).toHaveLength(0);
    expect(store.listEscrowEventsForOrder(order.id).map((e) => e.eventType)).toEqual([
      "ORDER_ACCEPTED",
      "ORDER_STARTED",
    ]);
    expect(store.getListing(listing.id)?.status).toBe("ASSIGNED");
  });
});

describe("escrow state machine", () => {
  function fundedOrder() {
    const owner = makeUser(store, `Owner ${Math.random()}`, `owner${Math.random()}@test.uz`);
    const worker = makeUser(store, `Worker ${Math.random()}`, `worker${Math.random()}@test.uz`);
    const listing = makeJob(store, owner, 5_000_000);
    const app = applyToListing(worker, listing.id, { message: "Tayyorman" }, store);
    const order = acceptApplication(owner, app.id, store);
    return { owner, worker, listing, order };
  }

  it("performer submits, client confirms and escrow releases net payout", () => {
    const { owner, worker, listing, order } = fundedOrder();

    // Wrong role cannot submit.
    expectAppError(
      () => submitWork(owner, { orderId: order.id, idempotencyKey: "key-submit-1" }, store),
      "FORBIDDEN",
    );

    const submitted = submitWork(
      worker,
      { orderId: order.id, idempotencyKey: "key-submit-1", note: "Tayyor" },
      store,
    );
    expect(submitted.status).toBe("SUBMITTED");

    // Idempotent replay does not duplicate event.
    submitWork(worker, { orderId: order.id, idempotencyKey: "key-submit-1" }, store);
    expect(
      store.listEscrowEventsForOrder(order.id).filter((e) => e.eventType === "WORK_SUBMITTED"),
    ).toHaveLength(1);

    // Performer cannot confirm.
    expectAppError(
      () => confirmRelease(worker, { orderId: order.id, idempotencyKey: "key-confirm-1" }, store),
      "FORBIDDEN",
    );

    const completed = confirmRelease(
      owner,
      { orderId: order.id, idempotencyKey: "key-confirm-1" },
      store,
    );
    expect(completed.status).toBe("COMPLETED");
    expect(store.getListing(listing.id)?.status).toBe("COMPLETED");

    const txns = store.listTransactionsByOrder(order.id);
    expect(txns.map((t) => t.kind)).toEqual(["ESCROW_HOLD", "ESCROW_RELEASE"]);
    const release = txns.find((t) => t.kind === "ESCROW_RELEASE")!;
    expect(release.amountTiyin).toBe(4_750_000);
    expect(release.userId).toBe(worker);

    // Replay with same key returns completed order, no duplicate release.
    const replay = confirmRelease(
      owner,
      { orderId: order.id, idempotencyKey: "key-confirm-1" },
      store,
    );
    expect(replay.status).toBe("COMPLETED");
    expect(store.listTransactionsByOrder(order.id)).toHaveLength(2);
  });

  it("dispute guards: participant only, performer cannot dispute FUNDED", () => {
    const { owner, worker, order } = fundedOrder();
    const outsider = makeUser(store, "Outsider", "out@test.uz");

    expectAppError(
      () => openDispute(outsider, { orderId: order.id, idempotencyKey: "key-dispute-out" }, store),
      "FORBIDDEN",
    );
    expectAppError(
      () => openDispute(worker, { orderId: order.id, idempotencyKey: "key-dispute-w" }, store),
      "CONFLICT",
    );

    const disputed = openDispute(
      owner,
      { orderId: order.id, idempotencyKey: "key-dispute-1", note: "Sifat past" },
      store,
    );
    expect(disputed.status).toBe("DISPUTED");

    // Client can still confirm and release after a dispute.
    const completed = confirmRelease(
      owner,
      { orderId: order.id, idempotencyKey: "key-confirm-after-dispute" },
      store,
    );
    expect(completed.status).toBe("COMPLETED");
  });

  it("refund returns the full amount to the client, reopens the listing and blocks non-client", () => {
    const { owner, worker, listing, order } = fundedOrder();

    expectAppError(
      () => refundOrder(worker, { orderId: order.id, idempotencyKey: "key-refund-w" }, store),
      "FORBIDDEN",
    );

    const refunded = refundOrder(
      owner,
      { orderId: order.id, idempotencyKey: "key-refund-1", note: "Bekor qildim" },
      store,
    );
    expect(refunded.status).toBe("REFUNDED");
    expect(store.getListing(listing.id)?.status).toBe("OPEN");

    const refund = store.listTransactionsByOrder(order.id).find((t) => t.kind === "REFUND")!;
    expect(refund.amountTiyin).toBe(5_000_000);
    expect(refund.userId).toBe(owner);

    // Replay is idempotent.
    refundOrder(owner, { orderId: order.id, idempotencyKey: "key-refund-1" }, store);
    expect(store.listTransactionsByOrder(order.id).filter((t) => t.kind === "REFUND")).toHaveLength(1);

    // Cannot refund after completion.
    expectAppError(
      () => refundOrder(owner, { orderId: order.id, idempotencyKey: "key-refund-2" }, store),
      "CONFLICT",
    );
  });

  it("ALMASHUV orders move through the same flow without writing transactions", () => {
    const owner = makeUser(store, "Owner", "owner@test.uz");
    const worker = makeUser(store, "Worker", "worker@test.uz");
    const listing = makeSwap(store, owner);
    const app = applyToListing(worker, listing.id, { message: "Almashamiz" }, store);
    const order = acceptApplication(owner, app.id, store);

    submitWork(worker, { orderId: order.id, idempotencyKey: "key-swap-submit" }, store);
    const completed = confirmRelease(
      owner,
      { orderId: order.id, idempotencyKey: "key-swap-confirm" },
      store,
    );
    expect(completed.status).toBe("COMPLETED");
    expect(store.listTransactionsByOrder(order.id)).toHaveLength(0);
    expect(store.getListing(listing.id)?.status).toBe("COMPLETED");
  });
});

describe("reviews", () => {
  function completedOrder() {
    const owner = makeUser(store, "Owner", "owner@test.uz");
    const worker = makeUser(store, "Worker", "worker@test.uz");
    const listing = makeJob(store, owner, 5_000_000);
    const app = applyToListing(worker, listing.id, { message: "Tayyorman" }, store);
    const order = acceptApplication(owner, app.id, store);
    submitWork(worker, { orderId: order.id, idempotencyKey: "key-review-submit" }, store);
    confirmRelease(owner, { orderId: order.id, idempotencyKey: "key-review-confirm" }, store);
    return { owner, worker, listing, order };
  }

  it("only allows participants to review completed orders, once each, and updates ratings", () => {
    const { owner, worker, listing, order } = completedOrder();
    const outsider = makeUser(store, "Outsider", "out@test.uz");

    expectAppError(
      () => createReview(outsider, { orderId: order.id, rating: 5, comment: "" }, store),
      "FORBIDDEN",
    );

    const review = createReview(
      owner,
      { orderId: order.id, rating: 5, comment: "Ajoyib ish" },
      store,
    );
    expect(review.targetUserId).toBe(worker);

    expectAppError(
      () => createReview(owner, { orderId: order.id, rating: 4, comment: "Yana" }, store),
      "CONFLICT",
    );

    const workerUser = store.findUserById(worker)!;
    expect(workerUser.ratingCount).toBe(1);
    expect(workerUser.ratingAvgX10).toBe(50);

    const listingAfter = store.getListing(listing.id)!;
    expect(listingAfter.reviewCount).toBe(1);
    expect(listingAfter.avgRatingTenths).toBe(50);

    // The performer can also review the client; target is derived server-side.
    const reverse = createReview(worker, { orderId: order.id, rating: 4, comment: "Yaxshi" }, store);
    expect(reverse.targetUserId).toBe(owner);
    expect(store.findUserById(owner)!.ratingAvgX10).toBe(40);
  });

  it("rejects reviews on non-completed orders", () => {
    const owner = makeUser(store, "Owner", "owner@test.uz");
    const worker = makeUser(store, "Worker", "worker@test.uz");
    const listing = makeJob(store, owner);
    const app = applyToListing(worker, listing.id, { message: "Tayyorman" }, store);
    const order = acceptApplication(owner, app.id, store);
    expectAppError(
      () => createReview(owner, { orderId: order.id, rating: 5, comment: "" }, store),
      "CONFLICT",
    );
  });
});

describe("auth & sessions", () => {
  it("registers, logs in and revokes sessions via sessionVersion", () => {
    const user = registerUser(
      { name: "Yangi User", email: "New@Test.uz", password: "secret123" },
      store,
    );
    expect(user.email).toBe("new@test.uz");
    expect(verifyPassword("secret123", user.passwordHash)).toBe(true);
    expect(verifyPassword("wrong", user.passwordHash)).toBe(false);

    const loggedIn = loginUser({ email: "new@test.uz", password: "secret123" }, store);
    expect(loggedIn.id).toBe(user.id);
    expectAppError(
      () => loginUser({ email: "new@test.uz", password: "nope" }, store),
      "UNAUTHORIZED",
    );

    const token = signSessionToken(user.id, user.sessionVersion);
    expect(resolveSessionUser(token, store)?.id).toBe(user.id);

    revokeSessions(user.id, store);
    expect(resolveSessionUser(token, store)).toBeNull();
    expect(resolveSessionUser("garbage", store)).toBeNull();
  });
});

describe("PRO subscription", () => {
  it("charges once per idempotency key and extends expiry on a new key", () => {
    const userId = makeUser(store, "Pro User", "pro@test.uz");
    const before = Date.now();

    const first = upgradeToPro(userId, "idem-pro-1", store);
    expect(first.replayed).toBe(false);
    expect(first.user.isPro).toBe(true);
    expect(first.transaction.kind).toBe("PRO_SUBSCRIPTION");
    expect(first.transaction.amountTiyin).toBe(2_900_000);
    const firstExpiry = new Date(first.user.proExpiresAt!).getTime();
    expect(firstExpiry).toBeGreaterThanOrEqual(before + 30 * 24 * 60 * 60 * 1000 - 5_000);
    expect(hasActivePro(store.findUserById(userId)!)).toBe(true);

    const replay = upgradeToPro(userId, "idem-pro-1", store);
    expect(replay.replayed).toBe(true);
    expect(replay.transaction.id).toBe(first.transaction.id);
    expect(store.findUserById(userId)!.proExpiresAt!.getTime()).toBe(firstExpiry);

    const second = upgradeToPro(userId, "idem-pro-2", store);
    expect(second.replayed).toBe(false);
    const secondExpiry = new Date(second.user.proExpiresAt!).getTime();
    expect(secondExpiry).toBeGreaterThan(firstExpiry + 29 * 24 * 60 * 60 * 1000);
    expect(store.listTransactionsByUser(userId)).toHaveLength(2);
  });
});

describe("admin panel operations", () => {
  const adminId = "user_admin";

  it("gates overview and mutations to admins and protects self-demotion", () => {
    const regular = makeUser(store, "Regular", "regular@test.uz");
    expectAppError(() => getAdminOverview(regular, store), "FORBIDDEN");
    expectAppError(
      () => adminSetUserRole(regular, { userId: regular, role: "ADMIN" }, store),
      "FORBIDDEN",
    );

    const overview = getAdminOverview(adminId, store);
    expect(overview.stats.users).toBe(store.listUsers().length);
    expect(overview.stats.orders).toBe(store.listOrders().length);
    expect(overview.users.some((user) => user.id === adminId && user.role === "ADMIN")).toBe(true);

    expectAppError(
      () => adminSetUserRole(adminId, { userId: adminId, role: "USER" }, store),
      "CONFLICT",
    );

    const promoted = adminSetUserRole(adminId, { userId: regular, role: "ADMIN" }, store);
    expect(promoted.role).toBe("ADMIN");
    const auditsAfterPromote = store.listAuditLogs().filter((log) => log.targetId === regular);
    expect(auditsAfterPromote).toHaveLength(1);
    expect(auditsAfterPromote[0].action).toBe("USER_ROLE_SET");

    // Replaying the same role does not write another audit entry.
    adminSetUserRole(adminId, { userId: regular, role: "ADMIN" }, store);
    expect(store.listAuditLogs().filter((log) => log.targetId === regular)).toHaveLength(1);

    const granted = adminSetUserPro(adminId, { userId: regular, active: true }, store);
    expect(granted.proActive).toBe(true);
    const revoked = adminSetUserPro(adminId, { userId: regular, active: false }, store);
    expect(revoked.proActive).toBe(false);
    expect(
      store
        .listAuditLogs()
        .filter((log) => log.targetId === regular)
        .map((log) => log.action)
        .sort(),
    ).toEqual(["USER_PRO_GRANTED", "USER_PRO_REVOKED", "USER_ROLE_SET"]);
  });

  it("hides and restores listings across feed, detail and applications", () => {
    const owner = makeUser(store, "Owner", "owner@test.uz");
    const worker = makeUser(store, "Worker", "worker@test.uz");
    const listing = makeJob(store, owner);

    const hidden = adminSetListingHidden(adminId, { listingId: listing.id, hidden: true }, store);
    expect(hidden.hiddenByAdmin).toBe(true);
    expect(listFeed({}, null, store).items.some((item) => item.id === listing.id)).toBe(false);
    expectAppError(() => getListingDetail(listing.id, null, store), "NOT_FOUND");
    expectAppError(
      () => applyToListing(worker, listing.id, { message: "Tayyorman" }, store),
      "CONFLICT",
    );

    // Owner and admin can still open a hidden listing.
    expect(getListingDetail(listing.id, owner, store).id).toBe(listing.id);
    expect(getListingDetail(listing.id, adminId, store).id).toBe(listing.id);

    adminSetListingHidden(adminId, { listingId: listing.id, hidden: false }, store);
    expect(listFeed({}, null, store).items.some((item) => item.id === listing.id)).toBe(true);
    const actions = store
      .listAuditLogs()
      .filter((log) => log.targetId === listing.id)
      .map((log) => log.action)
      .sort();
    expect(actions).toEqual(["LISTING_HIDDEN", "LISTING_RESTORED"]);
  });

  it("lets admins release and refund orders with idempotent audit entries", () => {
    const owner = makeUser(store, "Owner", "owner@test.uz");
    const worker = makeUser(store, "Worker", "worker@test.uz");

    const releaseListing = makeJob(store, owner, 5_000_000);
    const releaseApp = applyToListing(worker, releaseListing.id, { message: "Tayyorman" }, store);
    const releaseTarget = acceptApplication(owner, releaseApp.id, store);
    submitWork(worker, { orderId: releaseTarget.id, idempotencyKey: "rel-submit-1" }, store);
    expectAppError(
      () => adminReleaseOrder(owner, { orderId: releaseTarget.id, idempotencyKey: "rel-owner-1" }, store),
      "FORBIDDEN",
    );

    adminReleaseOrder(adminId, { orderId: releaseTarget.id, idempotencyKey: "admin-release-1" }, store);
    expect(store.getOrder(releaseTarget.id)?.status).toBe("COMPLETED");
    adminReleaseOrder(adminId, { orderId: releaseTarget.id, idempotencyKey: "admin-release-1" }, store);
    expect(
      store.listAuditLogs().filter((log) => log.targetId === releaseTarget.id),
    ).toHaveLength(1);

    const refundListing = makeJob(store, owner, 4_000_000);
    const refundApp = applyToListing(worker, refundListing.id, { message: "Tayyorman" }, store);
    const refundTarget = acceptApplication(owner, refundApp.id, store);
    adminRefundOrder(adminId, { orderId: refundTarget.id, idempotencyKey: "admin-refund-1" }, store);
    expect(store.getOrder(refundTarget.id)?.status).toBe("REFUNDED");
    expect(store.getListing(refundListing.id)?.status).toBe("OPEN");
    adminRefundOrder(adminId, { orderId: refundTarget.id, idempotencyKey: "admin-refund-1" }, store);
    expect(
      store.listAuditLogs().filter((log) => log.targetId === refundTarget.id),
    ).toHaveLength(1);
  });
});

describe("PRO benefits and analytics", () => {
  it("ranks active PRO authors first in the newest feed and PRO applicants first", () => {
    const nonProOwner = makeUser(store, "Non Pro Owner", "np-owner@test.uz");
    const proOwner = makeUser(store, "Pro Owner", "pro-owner@test.uz");
    upgradeToPro(proOwner, "pro-owner-key", store);

    const nonProListing = makeJob(store, nonProOwner);
    const proListing = makeJob(store, proOwner);
    const feed = listFeed({ sort: "newest" }, null, store).items;
    const proIndex = feed.findIndex((item) => item.id === proListing.id);
    const nonProIndex = feed.findIndex((item) => item.id === nonProListing.id);
    expect(proIndex).toBeGreaterThanOrEqual(0);
    expect(nonProIndex).toBeGreaterThan(proIndex);
    expect(feed[0].author.isPro).toBe(true);

    const owner = makeUser(store, "Owner", "owner@test.uz");
    const nonProWorker = makeUser(store, "Worker", "worker@test.uz");
    const proWorker = makeUser(store, "Pro Worker", "pro-worker@test.uz");
    upgradeToPro(proWorker, "pro-worker-key", store);
    const listing = makeJob(store, owner);
    const first = applyToListing(nonProWorker, listing.id, { message: "Oddiy ariza" }, store);
    const second = applyToListing(proWorker, listing.id, { message: "PRO ariza" }, store);

    const detail = getListingDetail(listing.id, owner, store);
    expect(detail.applications.map((application) => application.id)).toEqual([
      second.id,
      first.id,
    ]);
  });

  it("tracks views once per call and exposes analytics only to self", () => {
    const owner = makeUser(store, "Owner", "owner@test.uz");
    const worker = makeUser(store, "Worker", "worker@test.uz");
    const listing = makeJob(store, owner);
    applyToListing(worker, listing.id, { message: "Tayyorman" }, store);

    expect(trackListingView(listing.id, store).viewCount).toBe(1);
    expect(trackListingView(listing.id, store).viewCount).toBe(2);
    expect(getListingDetail(listing.id, worker, store).viewCount).toBe(2);

    const selfProfile = getProfile(owner, owner, store);
    expect(selfProfile.analytics).toEqual({ listingViews: 2, applicationsReceived: 1 });
    expect(getProfile(owner, worker, store).analytics).toBeNull();

    adminSetListingHidden("user_admin", { listingId: listing.id, hidden: true }, store);
    expectAppError(() => trackListingView(listing.id, store), "NOT_FOUND");
  });
});

describe("webhook handlers", () => {
  it("telegram /start returns a reply and ignores malformed updates", () => {
    expect(handleTelegramUpdate({ update_id: 1, message: { chat: { id: 1 }, text: "/start" } }).reply)
      .toContain("UstaYosh");
    expect(handleTelegramUpdate({ nope: true })).toEqual({ ok: true });
  });

  it("payme validates order and amount", () => {
    const owner = makeUser(store, "Owner", "owner@test.uz");
    const worker = makeUser(store, "Worker", "worker@test.uz");
    const listing = makeJob(store, owner, 5_000_000);
    const app = applyToListing(worker, listing.id, { message: "Tayyorman" }, store);
    const order = acceptApplication(owner, app.id, store);

    const ok = handlePaymeRequest(
      {
        id: 1,
        method: "CheckPerformTransaction",
        params: { amount: 5_000_000, account: { order_id: order.id } },
      },
      null,
      store,
    );
    expect(ok.result).toEqual({ allow: true });

    const badAmount = handlePaymeRequest(
      {
        id: 2,
        method: "CheckPerformTransaction",
        params: { amount: 1, account: { order_id: order.id } },
      },
      null,
      store,
    );
    expect(badAmount.error?.code).toBe(-31001);

    const missing = handlePaymeRequest(
      { id: 3, method: "CheckPerformTransaction", params: { amount: 1, account: { order_id: "nope" } } },
      null,
      store,
    );
    expect(missing.error?.code).toBe(-31050);
  });

  it("click validates order existence and amount", () => {
    const owner = makeUser(store, "Owner", "owner@test.uz");
    const worker = makeUser(store, "Worker", "worker@test.uz");
    const listing = makeJob(store, owner, 5_000_000);
    const app = applyToListing(worker, listing.id, { message: "Tayyorman" }, store);
    const order = acceptApplication(owner, app.id, store);

    const ok = handleClickRequest(
      {
        click_trans_id: 1,
        service_id: 2,
        merchant_trans_id: order.id,
        amount: 50_000,
        action: 0,
      },
      store,
    );
    expect(ok.error).toBe(0);

    const bad = handleClickRequest(
      {
        click_trans_id: 1,
        service_id: 2,
        merchant_trans_id: order.id,
        amount: 10,
        action: 0,
      },
      store,
    );
    expect(bad.error).toBe(-2);

    const missing = handleClickRequest(
      {
        click_trans_id: 1,
        service_id: 2,
        merchant_trans_id: "nope",
        amount: 50_000,
        action: 0,
      },
      store,
    );
    expect(missing.error).toBe(-5);
  });
});
