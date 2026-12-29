"use client";

import {
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  EyeOff,
  FileText,
  Inbox,
  Percent,
  RotateCcw,
  Search,
  ShieldCheck,
  Sparkles,
  TriangleAlert,
  Users,
  Wallet,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Avatar } from "@/components/avatar";
import { SelectMenu } from "@/components/select-menu";
import { StatusBadge } from "@/components/status-badge";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import type { AdminOverviewDTO } from "@/lib/dto";
import { formatUzs } from "@/lib/money";
import { formatDate, formatDateTime } from "@/lib/time";
import { trpc } from "@/lib/trpc";
import type { OrderStatus } from "@/lib/types";

type AdminTab = "orders" | "users" | "listings" | "audit";
type OrderFilter = "ALL" | "DISPUTED" | "ACTIVE" | "COMPLETED" | "REFUNDED";
type ListingFilter = "ALL" | "OPEN" | "HIDDEN" | "OTHER";

const ACTIVE_ORDER_STATUSES = new Set<OrderStatus>([
  "CREATED",
  "FUNDED",
  "IN_PROGRESS",
  "SUBMITTED",
]);

const TABS: ReadonlyArray<{
  value: AdminTab;
  key: "tabOrders" | "tabUsers" | "tabListings" | "tabAudit";
  icon: typeof FileText;
}> = [
  { value: "orders", key: "tabOrders", icon: FileText },
  { value: "users", key: "tabUsers", icon: Users },
  { value: "listings", key: "tabListings", icon: Clock },
  { value: "audit", key: "tabAudit", icon: ShieldCheck },
];

export function AdminPanel({
  initialOverview,
  viewerId,
}: {
  initialOverview: AdminOverviewDTO;
  viewerId: string;
}) {
  const t = useTranslations("admin");
  const tCard = useTranslations("card");
  const tRegions = useTranslations("regions");
  const locale = useLocale();
  const router = useRouter();
  const utils = trpc.useUtils();

  const overviewQuery = trpc.admin.overview.useQuery(undefined, {
    initialData: initialOverview,
  });
  const overview = overviewQuery.data ?? initialOverview;

  const setUserRole = trpc.admin.setUserRole.useMutation();
  const setUserPro = trpc.admin.setUserPro.useMutation();
  const setListingHidden = trpc.admin.setListingHidden.useMutation();
  const releaseOrder = trpc.admin.releaseOrder.useMutation();
  const refundOrder = trpc.admin.refundOrder.useMutation();

  const [tab, setTab] = useState<AdminTab>("orders");
  const [orderFilter, setOrderFilter] = useState<OrderFilter>("ALL");
  const [listingFilter, setListingFilter] = useState<ListingFilter>("ALL");
  const [userQuery, setUserQuery] = useState("");
  const [listingQuery, setListingQuery] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const orderKeysRef = useRef(new Map<string, string>());

  async function run(key: string, action: () => Promise<unknown>) {
    if (busy) return;
    setBusy(key);
    setNotice(null);
    setError(null);
    try {
      await action();
      await utils.admin.overview.invalidate();
      setNotice(t("actionDone"));
      router.refresh();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("errorGeneric"));
    } finally {
      setBusy(null);
    }
  }

  function idempotencyKeyFor(action: "release" | "refund", orderId: string): string {
    const mapKey = `${action}:${orderId}`;
    let key = orderKeysRef.current.get(mapKey);
    if (!key) {
      key = crypto.randomUUID();
      orderKeysRef.current.set(mapKey, key);
    }
    return key;
  }

  function handleRelease(orderId: string) {
    void run(`release:${orderId}`, async () => {
      await releaseOrder.mutateAsync({
        orderId,
        idempotencyKey: idempotencyKeyFor("release", orderId),
      });
      orderKeysRef.current.delete(`release:${orderId}`);
    });
  }

  function handleRefund(orderId: string) {
    void run(`refund:${orderId}`, async () => {
      await refundOrder.mutateAsync({
        orderId,
        idempotencyKey: idempotencyKeyFor("refund", orderId),
      });
      orderKeysRef.current.delete(`refund:${orderId}`);
    });
  }

  function handleRole(userId: string, role: "USER" | "ADMIN") {
    void run(`user-role:${userId}`, () => setUserRole.mutateAsync({ userId, role }));
  }

  function handlePro(userId: string, active: boolean) {
    void run(`user-pro:${userId}`, () => setUserPro.mutateAsync({ userId, active }));
  }

  function handleHidden(listingId: string, hidden: boolean) {
    void run(`listing-hidden:${listingId}`, () =>
      setListingHidden.mutateAsync({ listingId, hidden }),
    );
  }

  const stats = overview.stats;
  const statCards: Array<{
    label: string;
    value: string;
    icon: typeof Users;
    tone?: "accent" | "danger";
  }> = [
    { label: t("statUsers"), value: String(stats.users), icon: Users },
    { label: t("statProUsers"), value: String(stats.proUsers), icon: BadgeCheck },
    { label: t("statOpenListings"), value: String(stats.openListings), icon: FileText },
    { label: t("statHiddenListings"), value: String(stats.hiddenListings), icon: EyeOff },
    { label: t("statActiveOrders"), value: String(stats.activeOrders), icon: Clock },
    { label: t("statDisputes"), value: String(stats.disputes), icon: TriangleAlert, tone: "danger" },
    { label: t("statEscrowHeld"), value: formatUzs(stats.escrowHeldTiyin), icon: Wallet },
    { label: t("statGmv"), value: formatUzs(stats.gmvTiyin), icon: Sparkles },
    { label: t("statCommission"), value: formatUzs(stats.commissionTiyin), icon: Percent },
    { label: t("statProRevenue"), value: formatUzs(stats.proRevenueTiyin), icon: ShieldCheck },
  ];

  const orderFilterOptions = [
    { value: "ALL", label: t("orders.filterAll") },
    { value: "DISPUTED", label: t("orders.filterDisputed") },
    { value: "ACTIVE", label: t("orders.filterActive") },
    { value: "COMPLETED", label: t("orders.filterCompleted") },
    { value: "REFUNDED", label: t("orders.filterRefunded") },
  ];

  const listingFilterOptions = [
    { value: "ALL", label: t("listings.filterAll") },
    { value: "OPEN", label: t("listings.filterOpen") },
    { value: "HIDDEN", label: t("listings.filterHidden") },
    { value: "OTHER", label: t("listings.filterOther") },
  ];

  const visibleOrders = overview.orders.filter((order) => {
    if (orderFilter === "ALL") return true;
    if (orderFilter === "DISPUTED") return order.status === "DISPUTED";
    if (orderFilter === "COMPLETED") return order.status === "COMPLETED";
    if (orderFilter === "REFUNDED") return order.status === "REFUNDED";
    return ACTIVE_ORDER_STATUSES.has(order.status);
  });

  const normalizedUserQuery = userQuery.trim().toLowerCase();
  const visibleUsers = overview.users.filter((user) => {
    if (normalizedUserQuery.length === 0) return true;
    return (
      user.name.toLowerCase().includes(normalizedUserQuery) ||
      user.email.toLowerCase().includes(normalizedUserQuery)
    );
  });

  const normalizedListingQuery = listingQuery.trim().toLowerCase();
  const visibleListings = overview.listings.filter((listing) => {
    if (normalizedListingQuery.length > 0) {
      const matches =
        listing.title.toLowerCase().includes(normalizedListingQuery) ||
        listing.authorName.toLowerCase().includes(normalizedListingQuery);
      if (!matches) return false;
    }
    if (listingFilter === "ALL") return true;
    if (listingFilter === "HIDDEN") return listing.hiddenByAdmin;
    if (listingFilter === "OPEN") return listing.status === "OPEN" && !listing.hiddenByAdmin;
    return !listing.hiddenByAdmin && listing.status !== "OPEN";
  });

  return (
    <div className="space-y-6">
      {/* Stats */}
      <section
        aria-label={t("tabOrders")}
        className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5"
      >
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="card p-4">
              <span
                className={cn(
                  "grid h-9 w-9 place-items-center rounded-xl",
                  stat.tone === "danger"
                    ? "bg-danger-bg text-danger"
                    : "bg-accent-50 text-accent-ink",
                )}
              >
                <Icon size={17} strokeWidth={2} aria-hidden="true" />
              </span>
              <p className="mt-3 text-lg leading-tight font-extrabold tracking-[-0.02em] break-words text-ink">
                {stat.value}
              </p>
              <p className="mt-1.5 text-xs leading-snug font-semibold text-muted">{stat.label}</p>
            </div>
          );
        })}
      </section>

      {/* Tabs */}
      <div
        role="group"
        aria-label={t("tabsLabel")}
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      >
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.value;
          return (
            <button
              key={item.value}
              type="button"
              aria-pressed={active}
              onClick={() => setTab(item.value)}
              className={cn(
                "inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-bold transition-colors",
                active
                  ? "border-transparent bg-accent-700 text-white"
                  : "card-soft text-ink-2 hover:text-ink",
              )}
            >
              <Icon size={16} strokeWidth={2.1} aria-hidden="true" />
              {t(item.key)}
            </button>
          );
        })}
      </div>

      {notice ? (
        <p
          role="status"
          aria-live="polite"
          className="flex items-center gap-2 rounded-2xl bg-accent-50 px-4 py-3 text-sm font-bold text-accent-ink"
        >
          <CheckCircle2 size={17} strokeWidth={2.2} aria-hidden="true" />
          {notice}
        </p>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-2xl bg-danger-bg px-4 py-3 text-sm font-semibold text-danger"
        >
          <TriangleAlert size={17} strokeWidth={2.2} aria-hidden="true" className="mt-0.5 shrink-0" />
          {error}
        </p>
      ) : null}

      {/* Orders */}
      {tab === "orders" ? (
        <section aria-label={t("tabOrders")} className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="w-full sm:max-w-56">
              <span className="label">{t("orders.filterLabel")}</span>
              <SelectMenu
                value={orderFilter}
                onChange={(value) => setOrderFilter(value as OrderFilter)}
                options={orderFilterOptions}
                ariaLabel={t("orders.filterLabel")}
                size="sm"
              />
            </div>
            <span className="badge badge-neutral">{visibleOrders.length}</span>
          </div>

          {visibleOrders.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line-strong px-4 py-8 text-center text-sm text-muted">
              {t("orders.empty")}
            </p>
          ) : (
            <ul className="space-y-3">
              {visibleOrders.map((order) => (
                <li key={order.id} className="card p-4 sm:p-5">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <Link
                        href={`/listing/${order.listingId}`}
                        className="inline-flex min-h-6 items-center rounded text-body font-extrabold tracking-tight text-ink transition-colors hover:text-accent-ink"
                      >
                        {order.listingTitle}
                      </Link>
                      <p className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-muted">
                        <span
                          className={cn(
                            "badge badge-sm",
                            order.listingType === "ISH_BOR" ? "badge-job" : "badge-swap",
                          )}
                        >
                          {order.listingType === "ISH_BOR" ? tCard("job") : tCard("swap")}
                        </span>
                        <span>{formatDateTime(order.createdAt, locale)}</span>
                      </p>
                    </div>
                    <StatusBadge kind="order" status={order.status} />
                  </div>

                  <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                    <div className="min-w-0">
                      <dt className="text-xs text-muted">{t("orders.client")}</dt>
                      <dd className="mt-0.5 text-sm font-bold break-words text-ink">
                        {order.client.name}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs text-muted">{t("orders.performer")}</dt>
                      <dd className="mt-0.5 text-sm font-bold break-words text-ink">
                        {order.performer.name}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs text-muted">{t("orders.amount")}</dt>
                      <dd className="mt-0.5 text-sm font-bold tabular-nums text-ink">
                        {formatUzs(order.amountTiyin)}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs text-muted">{t("orders.commission")}</dt>
                      <dd className="mt-0.5 text-sm font-bold tabular-nums text-ink">
                        {formatUzs(order.commissionTiyin)}
                      </dd>
                    </div>
                    <div className="min-w-0">
                      <dt className="text-xs text-muted">{t("orders.payout")}</dt>
                      <dd className="mt-0.5 text-sm font-bold tabular-nums text-ink">
                        {formatUzs(order.performerPayoutTiyin)}
                      </dd>
                    </div>
                  </dl>

                  {order.canRelease || order.canRefund ? (
                    <div className="mt-4 flex flex-wrap gap-2 border-t border-line pt-4">
                      {order.canRelease ? (
                        <button
                          type="button"
                          onClick={() => handleRelease(order.id)}
                          disabled={busy !== null}
                          className="btn btn-primary btn-sm flex-1 sm:flex-none"
                        >
                          <Check size={15} strokeWidth={2.5} aria-hidden="true" />
                          {busy === `release:${order.id}`
                            ? t("orders.releasing")
                            : t("orders.release")}
                        </button>
                      ) : null}
                      {order.canRefund ? (
                        <button
                          type="button"
                          onClick={() => handleRefund(order.id)}
                          disabled={busy !== null}
                          className="btn btn-danger btn-sm flex-1 sm:flex-none"
                        >
                          <RotateCcw size={15} strokeWidth={2.3} aria-hidden="true" />
                          {busy === `refund:${order.id}`
                            ? t("orders.refunding")
                            : t("orders.refund")}
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}

      {/* Users */}
      {tab === "users" ? (
        <section aria-label={t("tabUsers")} className="space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div className="w-full sm:max-w-sm">
              <label htmlFor="admin-user-search" className="label">
                {t("users.searchLabel")}
              </label>
              <div className="relative">
                <Search
                  size={16}
                  strokeWidth={2.1}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
                />
                <input
                  id="admin-user-search"
                  type="search"
                  value={userQuery}
                  onChange={(event) => setUserQuery(event.target.value)}
                  placeholder={t("users.searchPlaceholder")}
                  className="field field-sm field-icon-left"
                />
              </div>
            </div>
            <span className="badge badge-neutral">{visibleUsers.length}</span>
          </div>

          {visibleUsers.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line-strong px-4 py-8 text-center text-sm text-muted">
              {t("users.empty")}
            </p>
          ) : (
            <ul className="space-y-3">
              {visibleUsers.map((user) => {
                const isSelf = user.id === viewerId;
                const roleKey = `user-role:${user.id}`;
                const proKey = `user-pro:${user.id}`;
                return (
                  <li key={user.id} className="card-soft p-4">
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                      <div className="flex min-w-0 items-start gap-3">
                        <Avatar name={user.name} image={user.image} size={42} />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="text-sm font-extrabold tracking-tight text-ink">
                              {user.name}
                            </p>
                            {isSelf ? (
                              <span className="badge badge-neutral badge-sm">
                                {t("users.selfNote")}
                              </span>
                            ) : null}
                            <span
                              className={cn(
                                "badge badge-sm",
                                user.role === "ADMIN" ? "badge-info" : "badge-neutral",
                              )}
                            >
                              {user.role === "ADMIN"
                                ? t("users.roleAdmin")
                                : t("users.roleUser")}
                            </span>
                            {user.proActive ? (
                              <span className="badge badge-success badge-sm">PRO</span>
                            ) : null}
                          </div>
                          <p className="mt-1 text-xs break-all text-muted">{user.email}</p>
                          <p className="mt-1 text-xs text-muted">
                            {user.proActive && user.proExpiresAt
                              ? t("users.proActiveUntil", {
                                  date: formatDate(user.proExpiresAt, locale),
                                })
                              : user.proActive
                                ? "PRO"
                                : t("users.proInactive")}
                            {" · "}
                            {t("users.joined", { date: formatDate(user.createdAt, locale) })}
                          </p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 lg:shrink-0">
                        <button
                          type="button"
                          onClick={() => handleRole(user.id, user.role === "ADMIN" ? "USER" : "ADMIN")}
                          disabled={busy !== null || isSelf}
                          aria-busy={busy === roleKey}
                          title={isSelf ? t("users.selfNote") : undefined}
                          className="btn btn-secondary btn-sm"
                        >
                          <ShieldCheck size={14} strokeWidth={2.2} aria-hidden="true" />
                          {user.role === "ADMIN" ? t("users.makeUser") : t("users.makeAdmin")}
                        </button>
                        <button
                          type="button"
                          onClick={() => handlePro(user.id, !user.proActive)}
                          disabled={busy !== null}
                          aria-busy={busy === proKey}
                          className="btn btn-secondary btn-sm"
                        >
                          <BadgeCheck size={14} strokeWidth={2.2} aria-hidden="true" />
                          {user.proActive ? t("users.revokePro") : t("users.grantPro")}
                        </button>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {/* Listings */}
      {tab === "listings" ? (
        <section aria-label={t("tabListings")} className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-end sm:justify-between">
            <div className="w-full sm:max-w-sm">
              <label htmlFor="admin-listing-search" className="label">
                {t("listings.searchLabel")}
              </label>
              <div className="relative">
                <Search
                  size={16}
                  strokeWidth={2.1}
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-muted"
                />
                <input
                  id="admin-listing-search"
                  type="search"
                  value={listingQuery}
                  onChange={(event) => setListingQuery(event.target.value)}
                  placeholder={t("listings.searchPlaceholder")}
                  className="field field-sm field-icon-left"
                />
              </div>
            </div>
            <div className="w-full sm:w-52">
              <span className="label">{t("listings.filterLabel")}</span>
              <SelectMenu
                value={listingFilter}
                onChange={(value) => setListingFilter(value as ListingFilter)}
                options={listingFilterOptions}
                ariaLabel={t("listings.filterLabel")}
                size="sm"
              />
            </div>
            <span className="badge badge-neutral self-start sm:self-end">
              {visibleListings.length}
            </span>
          </div>

          {visibleListings.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line-strong px-4 py-8 text-center text-sm text-muted">
              {t("listings.empty")}
            </p>
          ) : (
            <ul className="space-y-3">
              {visibleListings.map((listing) => {
                const hideKey = `listing-hidden:${listing.id}`;
                const isBusy = busy === hideKey;
                const isJob = listing.type === "ISH_BOR";
                return (
                  <li key={listing.id} className="card-soft p-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <Link
                            href={`/listing/${listing.id}`}
                            className="inline-flex min-h-6 items-center rounded text-body leading-snug font-extrabold tracking-[-0.01em] text-ink transition-colors hover:text-accent-ink"
                          >
                            {listing.title}
                          </Link>
                          <StatusBadge kind="listing" status={listing.status} />
                          <span className={cn("badge badge-sm", isJob ? "badge-job" : "badge-swap")}>
                            {isJob ? tCard("job") : tCard("swap")}
                          </span>
                          {listing.hiddenByAdmin ? (
                            <span className="badge badge-danger badge-sm">
                              {t("listings.hiddenBadge")}
                            </span>
                          ) : null}
                        </div>
                        <p className="mt-1.5 text-xs text-muted">
                          {t("listings.author")}: {listing.authorName} · {tRegions(listing.region)}
                          {isJob && listing.priceTiyin != null
                            ? ` · ${formatUzs(listing.priceTiyin)}`
                            : ""}
                        </p>
                        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted">
                          <span className="inline-flex items-center gap-1">
                            <Eye size={12} strokeWidth={2.2} aria-hidden="true" />
                            {t("listings.views", { count: listing.viewCount })}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Inbox size={12} strokeWidth={2.2} aria-hidden="true" />
                            {t("listings.applications", { count: listing.applicationsCount })}
                          </span>
                          <span>{formatDateTime(listing.createdAt, locale)}</span>
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-2 sm:shrink-0">
                        {listing.hiddenByAdmin ? (
                          <button
                            type="button"
                            onClick={() => handleHidden(listing.id, false)}
                            disabled={busy !== null}
                            className="btn btn-secondary btn-sm"
                          >
                            <RotateCcw size={14} strokeWidth={2.3} aria-hidden="true" />
                            {isBusy ? t("listings.restoring") : t("listings.restore")}
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleHidden(listing.id, true)}
                            disabled={busy !== null}
                            className="btn btn-danger btn-sm"
                          >
                            <EyeOff size={14} strokeWidth={2.2} aria-hidden="true" />
                            {isBusy ? t("listings.hiding") : t("listings.hide")}
                          </button>
                        )}
                        <Link href={`/listing/${listing.id}`} className="btn btn-ghost btn-sm">
                          {t("listings.openListing")}
                        </Link>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {/* Audit log */}
      {tab === "audit" ? (
        <section aria-label={t("tabAudit")} className="space-y-4">
          {overview.audit.length === 0 ? (
            <p className="rounded-2xl border border-dashed border-line-strong px-4 py-8 text-center text-sm text-muted">
              {t("audit.empty")}
            </p>
          ) : (
            <ul className="space-y-2.5">
              {overview.audit.map((log) => (
                <li
                  key={log.id}
                  className="card-soft flex flex-col gap-1.5 p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-extrabold tracking-tight text-ink">
                      {t(`audit.actions.${log.action}`)}
                    </p>
                    <p className="mt-0.5 text-xs break-words text-muted">{log.targetLabel}</p>
                  </div>
                  <div className="shrink-0 text-xs text-muted sm:text-right">
                    <p className="font-semibold text-ink-2">{t("audit.by", { name: log.actorName })}</p>
                    <p className="mt-0.5">{formatDateTime(log.createdAt, locale)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      ) : null}
    </div>
  );
}
