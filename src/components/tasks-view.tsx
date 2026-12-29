"use client";

import {
  ArrowLeftRight,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  FileText,
  Info,
  RotateCcw,
  Send,
  Star,
  TriangleAlert,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useRef, useState, type FormEvent } from "react";
import { Avatar } from "@/components/avatar";
import { SegmentedTabs, type SegmentedOption } from "@/components/segmented-tabs";
import { StatusBadge } from "@/components/status-badge";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import type { ListingDTO, MyApplicationDTO, OrderDTO } from "@/lib/dto";
import { formatRating, formatUzs } from "@/lib/money";
import { formatDateTime } from "@/lib/time";
import { trpc } from "@/lib/trpc";
import { useTimeAgo } from "@/lib/use-time-ago";

type TasksTab = "orders" | "listings" | "applications";
type OrderAction = "submit" | "confirm" | "dispute" | "refund" | "review";

export function TasksView() {
  const t = useTranslations("tasks");
  const router = useRouter();
  const utils = trpc.useUtils();
  const [tab, setTab] = useState<TasksTab>("orders");

  const orders = trpc.order.mine.useQuery(undefined);
  const myListings = trpc.listing.my.useQuery();
  const myApplications = trpc.application.mine.useQuery();

  const refreshAll = useCallback(async () => {
    await Promise.allSettled([
      utils.order.mine.invalidate(),
      utils.listing.my.invalidate(),
      utils.listing.list.invalidate(),
      utils.application.mine.invalidate(),
      utils.listing.stats.invalidate(),
    ]);
    router.refresh();
  }, [utils, router]);

  const tabOptions: ReadonlyArray<SegmentedOption<TasksTab>> = [
    { value: "orders", label: t("tabOrders"), count: orders.data?.length },
    { value: "listings", label: t("tabListings"), count: myListings.data?.length },
    { value: "applications", label: t("tabApplications"), count: myApplications.data?.length },
  ];

  return (
    <div>
      <SegmentedTabs
        options={tabOptions}
        value={tab}
        onChange={setTab}
        ariaLabel={t("tabsLabel")}
        className="w-full sm:w-auto"
      />

      <div className="mt-6">
        {tab === "orders" ? <OrdersPanel onChanged={refreshAll} /> : null}
        {tab === "listings" ? <MyListingsPanel onChanged={refreshAll} /> : null}
        {tab === "applications" ? <MyApplicationsPanel onChanged={refreshAll} /> : null}
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Shared panel states                                                        */
/* -------------------------------------------------------------------------- */

function PanelSkeleton() {
  return (
    <div className="space-y-4" aria-busy="true">
      {[0, 1, 2].map((index) => (
        <div key={index} className="card p-5 md:p-6" aria-hidden="true">
          <div className="flex gap-2">
            <div className="skeleton h-6 w-24 rounded-full" />
            <div className="skeleton h-6 w-16 rounded-full" />
          </div>
          <div className="skeleton mt-3 h-5 w-2/3" />
          <div className="skeleton mt-4 h-14 w-full rounded-2xl" />
          <div className="mt-4 grid gap-2 sm:grid-cols-3">
            <div className="skeleton h-14 w-full rounded-xl" />
            <div className="skeleton h-14 w-full rounded-xl" />
            <div className="skeleton h-14 w-full rounded-xl" />
          </div>
        </div>
      ))}
    </div>
  );
}

function PanelError({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("tasks");
  const tCommon = useTranslations("common");
  return (
    <div className="card-soft flex flex-col items-center px-6 py-12 text-center">
      <span className="grid h-12 w-12 place-items-center rounded-2xl bg-danger-bg text-danger">
        <TriangleAlert size={22} strokeWidth={2} aria-hidden="true" />
      </span>
      <p className="mt-3 text-sm font-semibold text-ink-2">{t("errorGeneric")}</p>
      <button type="button" onClick={onRetry} className="btn btn-secondary btn-sm mt-4">
        <RotateCcw size={15} strokeWidth={2.2} aria-hidden="true" />
        {tCommon("retry")}
      </button>
    </div>
  );
}

interface EmptyStateProps {
  icon: typeof FileText;
  title: string;
  desc: string;
  cta?: string;
  href?: string;
}

function EmptyState({ icon: Icon, title, desc, cta, href }: EmptyStateProps) {
  return (
    <div className="card-soft flex flex-col items-center px-6 py-12 text-center">
      <span className="grid h-14 w-14 place-items-center rounded-2xl bg-accent-50 text-accent-ink">
        <Icon size={24} strokeWidth={2} aria-hidden="true" />
      </span>
      <h3 className="mt-4 text-lg font-extrabold tracking-tight">{title}</h3>
      <p className="mt-1 max-w-md text-sm leading-relaxed text-muted">{desc}</p>
      {cta && href ? (
        <Link href={href} className="btn btn-secondary mt-5">
          {cta}
        </Link>
      ) : null}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Orders                                                                     */
/* -------------------------------------------------------------------------- */

function OrdersPanel({ onChanged }: { onChanged: () => Promise<void> }) {
  const t = useTranslations("tasks");
  const orders = trpc.order.mine.useQuery(undefined);

  if (orders.isPending) return <PanelSkeleton />;
  if (orders.isError) return <PanelError onRetry={() => void orders.refetch()} />;
  if (!orders.data || orders.data.length === 0) {
    return (
      <EmptyState
        icon={FileText}
        title={t("ordersEmptyTitle")}
        desc={t("ordersEmptyDesc")}
        cta={t("browseFeed")}
        href="/"
      />
    );
  }

  return (
    <div className="space-y-4">
      {orders.data.map((order) => (
        <OrderCard key={order.id} order={order} onChanged={onChanged} />
      ))}
    </div>
  );
}

function EventLabel({ eventType }: { eventType: string }) {
  const t = useTranslations("tasks");
  switch (eventType) {
    case "ORDER_ACCEPTED":
      return <>{t("events.ORDER_ACCEPTED")}</>;
    case "ORDER_FUNDED":
      return <>{t("events.ORDER_FUNDED")}</>;
    case "ORDER_STARTED":
      return <>{t("events.ORDER_STARTED")}</>;
    case "WORK_SUBMITTED":
      return <>{t("events.WORK_SUBMITTED")}</>;
    case "ORDER_COMPLETED":
      return <>{t("events.ORDER_COMPLETED")}</>;
    case "DISPUTE_OPENED":
      return <>{t("events.DISPUTE_OPENED")}</>;
    case "ORDER_REFUNDED":
      return <>{t("events.ORDER_REFUNDED")}</>;
    default:
      return <>{eventType}</>;
  }
}

function OrderCard({ order, onChanged }: { order: OrderDTO; onChanged: () => Promise<void> }) {
  const t = useTranslations("tasks");
  const tCard = useTranslations("card");
  const locale = useLocale();
  const createdLabel = useTimeAgo(order.createdAt);

  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<OrderAction | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState("");
  const [justReviewed, setJustReviewed] = useState(false);
  const keysRef = useRef<Record<string, string>>({});

  const submit = trpc.order.submit.useMutation();
  const confirm = trpc.order.confirm.useMutation();
  const dispute = trpc.order.dispute.useMutation();
  const refund = trpc.order.refund.useMutation();
  const review = trpc.review.create.useMutation();

  const isClient = order.viewerRole === "client";
  const isPerformer = !isClient;
  const isMoney = order.amountTiyin > 0;
  const status = order.status;

  const canSubmit = isPerformer && (status === "FUNDED" || status === "IN_PROGRESS");
  const canConfirm = isClient && (status === "SUBMITTED" || status === "DISPUTED");
  const canRefund =
    isClient &&
    (status === "FUNDED" || status === "IN_PROGRESS" || status === "SUBMITTED" || status === "DISPUTED");
  const canDispute =
    (isClient && (status === "FUNDED" || status === "IN_PROGRESS" || status === "SUBMITTED")) ||
    (isPerformer && (status === "IN_PROGRESS" || status === "SUBMITTED"));
  const canReview = status === "COMPLETED" && !order.reviewLeft;
  const showNote = canSubmit || canDispute;

  const commissionPercent =
    order.commissionBps % 100 === 0
      ? String(order.commissionBps / 100)
      : (order.commissionBps / 100).toFixed(1);

  function keyFor(action: Exclude<OrderAction, "review">): string {
    const key = `${order.id}:${action}`;
    if (!keysRef.current[key]) keysRef.current[key] = crypto.randomUUID();
    return keysRef.current[key];
  }

  async function runAction(action: Exclude<OrderAction, "review">) {
    if (pendingAction) return;
    setError(null);
    setPendingAction(action);
    const idempotencyKey = keyFor(action);
    const trimmedNote = note.trim();
    const payload = {
      orderId: order.id,
      idempotencyKey,
      ...(trimmedNote ? { note: trimmedNote } : {}),
    };

    try {
      if (action === "submit") await submit.mutateAsync(payload);
      else if (action === "confirm") await confirm.mutateAsync(payload);
      else if (action === "dispute") await dispute.mutateAsync(payload);
      else await refund.mutateAsync(payload);

      delete keysRef.current[`${order.id}:${action}`];
      setNote("");
      await onChanged();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("errorGeneric"));
    } finally {
      setPendingAction(null);
    }
  }

  async function handleReview(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingAction) return;
    setError(null);
    setPendingAction("review");
    try {
      await review.mutateAsync({
        orderId: order.id,
        rating: reviewRating,
        comment: reviewComment.trim(),
      });
      setJustReviewed(true);
      setReviewComment("");
      await onChanged();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("errorGeneric"));
    } finally {
      setPendingAction(null);
    }
  }

  return (
    <article className="card p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge kind="order" status={order.status} />
            <span className={cn("badge", isMoney ? "badge-job" : "badge-swap")}>
              {isMoney ? (
                <Briefcase size={12} strokeWidth={2.2} aria-hidden="true" />
              ) : (
                <ArrowLeftRight size={12} strokeWidth={2.2} aria-hidden="true" />
              )}
              {isMoney ? tCard("job") : tCard("swap")}
            </span>
            <span className="badge badge-neutral">
              {isClient ? t("clientRole") : t("performerRole")}
            </span>
          </div>
          <h3 className="mt-2.5 text-title-sm leading-snug font-extrabold tracking-[-0.02em] text-ink">
            <Link
              href={`/listing/${order.listingId}`}
              className="inline-flex min-h-6 items-center rounded-sm transition-colors hover:text-accent-ink"
            >
              {order.listingTitle}
            </Link>
          </h3>
        </div>
        <span
          className="inline-flex shrink-0 items-center gap-1.5 text-xs text-muted"
          suppressHydrationWarning
        >
          <Clock size={13} strokeWidth={2.1} aria-hidden="true" />
          {createdLabel}
        </span>
      </div>

      <div className="mt-4 flex items-center gap-3 rounded-2xl bg-paper-2 px-3.5 py-3">
        <Avatar name={order.counterpart.name} image={order.counterpart.image} size={34} />
        <div className="min-w-0 flex-1">
          <p className="text-micro font-bold tracking-[0.12em] text-muted uppercase">
            {t("counterpart")}
          </p>
          <Link
            href={`/profile?id=${order.counterpart.id}`}
            className="block max-w-full truncate rounded-sm py-0.5 text-sm font-bold text-ink transition-colors hover:text-accent-ink"
          >
            {order.counterpart.name}
          </Link>
        </div>
      </div>

      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-3">
        {isMoney ? (
          <>
            <div className="rounded-xl border border-line bg-surface-soft px-3.5 py-2.5">
              <dt className="text-caption font-semibold text-muted">{t("amount")}</dt>
              <dd className="mt-0.5 font-extrabold tracking-tight text-ink">
                {formatUzs(order.amountTiyin)}
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-surface-soft px-3.5 py-2.5">
              <dt className="text-caption font-semibold text-muted">
                {t("commission", { percent: commissionPercent })}
              </dt>
              <dd className="mt-0.5 font-extrabold tracking-tight text-ink">
                {formatUzs(order.commissionTiyin)}
              </dd>
            </div>
            <div className="rounded-xl border border-line bg-surface-soft px-3.5 py-2.5">
              <dt className="text-caption font-semibold text-muted">
                {isClient ? t("payout") : t("yourEarnings")}
              </dt>
              <dd className="mt-0.5 font-extrabold tracking-tight text-accent-ink">
                {formatUzs(order.performerPayoutTiyin)}
              </dd>
            </div>
          </>
        ) : (
          <div className="rounded-xl border border-line bg-sand-50 px-3.5 py-2.5 text-meta font-semibold text-sand-ink sm:col-span-3">
            {t("swapNoMoney")}
          </div>
        )}
      </dl>

      {status === "DISPUTED" ? (
        <p className="mt-4 rounded-2xl bg-warn-bg px-3.5 py-3 text-meta leading-relaxed text-warn">
          {t("disputedNote")}
        </p>
      ) : null}

      {canSubmit || canConfirm || canDispute || canRefund ? (
        <div className="mt-4 border-t border-line pt-4">
          {showNote ? (
            <div className="mb-3">
              <label htmlFor={`order-note-${order.id}`} className="label">
                {t("workNoteLabel")}
              </label>
              <textarea
                id={`order-note-${order.id}`}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder={t("workNotePlaceholder")}
                className="field field-sm"
                rows={2}
                maxLength={500}
              />
            </div>
          ) : null}

          {canConfirm ? (
            <p className="mb-3 flex items-start gap-2 text-xs leading-relaxed text-muted">
              <Info
                size={15}
                strokeWidth={2.1}
                aria-hidden="true"
                className="mt-0.5 shrink-0 text-accent-ink"
              />
              {t("releaseConfirmHint", {
                payout: formatUzs(order.performerPayoutTiyin),
                commission: formatUzs(order.commissionTiyin),
              })}
            </p>
          ) : null}

          <div className="flex flex-wrap gap-2">
            {canSubmit ? (
              <button
                type="button"
                onClick={() => void runAction("submit")}
                disabled={pendingAction !== null}
                className="btn btn-primary flex-1 sm:flex-none"
              >
                <Send size={16} strokeWidth={2.2} aria-hidden="true" />
                {pendingAction === "submit" ? t("submittingWork") : t("submitWork")}
              </button>
            ) : null}

            {canConfirm ? (
              <button
                type="button"
                onClick={() => void runAction("confirm")}
                disabled={pendingAction !== null}
                className="btn btn-primary flex-1 sm:flex-none"
              >
                <CheckCircle2 size={16} strokeWidth={2.2} aria-hidden="true" />
                {pendingAction === "confirm" ? t("confirming") : t("confirmRelease")}
              </button>
            ) : null}

            {canDispute ? (
              <button
                type="button"
                onClick={() => void runAction("dispute")}
                disabled={pendingAction !== null}
                className="btn btn-danger flex-1 sm:flex-none"
              >
                <TriangleAlert size={15} strokeWidth={2.2} aria-hidden="true" />
                {pendingAction === "dispute" ? t("disputing") : t("openDispute")}
              </button>
            ) : null}

            {canRefund ? (
              <button
                type="button"
                onClick={() => void runAction("refund")}
                disabled={pendingAction !== null}
                className="btn btn-danger flex-1 sm:flex-none"
              >
                <RotateCcw size={15} strokeWidth={2.2} aria-hidden="true" />
                {pendingAction === "refund" ? t("refunding") : t("refund")}
              </button>
            ) : null}
          </div>

          {canDispute ? (
            <p className="mt-3 text-xs leading-relaxed text-muted">{t("disputeHint")}</p>
          ) : null}
        </div>
      ) : null}

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-2xl bg-danger-bg px-3.5 py-2.5 text-meta font-semibold text-danger"
        >
          {error}
        </p>
      ) : null}

      {status === "COMPLETED" ? (
        <div className="mt-4 border-t border-line pt-4">
          {order.reviewLeft ? (
            <p className="inline-flex items-center gap-2 text-sm font-bold text-accent-ink">
              <CheckCircle2 size={16} strokeWidth={2.2} aria-hidden="true" />
              {justReviewed ? t("reviewThanks") : t("reviewDone")}
            </p>
          ) : canReview ? (
            <form onSubmit={handleReview}>
              <p className="text-sm font-extrabold tracking-tight text-ink">{t("reviewTitle")}</p>
              <fieldset className="mt-2">
                <legend className="label">{t("reviewRatingLabel")}</legend>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((value) => (
                    <label key={value} className="relative inline-flex cursor-pointer">
                      <input
                        type="radio"
                        name={`rating-${order.id}`}
                        value={value}
                        checked={reviewRating === value}
                        onChange={() => setReviewRating(value)}
                        className="peer sr-only"
                      />
                      <span
                        className={cn(
                          "grid h-10 w-10 place-items-center rounded-full text-[var(--star)] transition-colors hover:bg-[color-mix(in_srgb,var(--star)_14%,transparent)] peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--focus)]",
                          value <= reviewRating &&
                            "bg-[color-mix(in_srgb,var(--star)_12%,transparent)]",
                        )}
                      >
                        <Star
                          size={20}
                          strokeWidth={1.9}
                          aria-hidden="true"
                          className={value <= reviewRating ? "fill-[var(--star)]" : "opacity-40"}
                        />
                        <span className="sr-only">{t("reviewStars", { count: value })}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="mt-3">
                <label htmlFor={`review-comment-${order.id}`} className="label">
                  {t("reviewCommentLabel")}
                </label>
                <textarea
                  id={`review-comment-${order.id}`}
                  value={reviewComment}
                  onChange={(event) => setReviewComment(event.target.value)}
                  placeholder={t("reviewCommentPlaceholder")}
                  className="field field-sm"
                  rows={2}
                  maxLength={1000}
                />
              </div>

              <button
                type="submit"
                disabled={pendingAction !== null}
                className="btn btn-secondary btn-sm mt-3"
              >
                <Star size={14} strokeWidth={2.2} aria-hidden="true" />
                {pendingAction === "review" ? t("reviewSubmitting") : t("reviewSubmit")}
              </button>
            </form>
          ) : null}
        </div>
      ) : null}

      {order.events.length > 0 ? (
        <details className="group mt-4 border-t border-line pt-3.5">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-lg text-xs font-bold text-ink-2 select-none">
            <span className="inline-flex items-center gap-1.5">
              <Clock size={13} strokeWidth={2.2} aria-hidden="true" />
              {t("timelineTitle")} ({order.events.length})
            </span>
            <ChevronDown
              size={14}
              strokeWidth={2.4}
              aria-hidden="true"
              className="transition-transform duration-200 group-open:rotate-180"
            />
          </summary>
          <ol className="mt-3 space-y-2">
            {order.events.map((event) => (
              <li key={event.id} className="flex items-start gap-2.5 text-xs">
                <span aria-hidden="true" className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-ink-2">
                    <EventLabel eventType={event.eventType} />
                  </span>
                  <span className="text-muted">{formatDateTime(event.createdAt, locale)}</span>
                </span>
              </li>
            ))}
          </ol>
        </details>
      ) : null}
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/* My listings                                                                */
/* -------------------------------------------------------------------------- */

function MyListingsPanel({ onChanged }: { onChanged: () => Promise<void> }) {
  const t = useTranslations("tasks");
  const myListings = trpc.listing.my.useQuery();

  if (myListings.isPending) return <PanelSkeleton />;
  if (myListings.isError) return <PanelError onRetry={() => void myListings.refetch()} />;
  if (!myListings.data || myListings.data.length === 0) {
    return (
      <EmptyState
        icon={Briefcase}
        title={t("listingsEmptyTitle")}
        desc={t("listingsEmptyDesc")}
        cta={t("createListing")}
        href="/post"
      />
    );
  }

  return (
    <div className="space-y-4">
      {myListings.data.map((listing) => (
        <MyListingCard key={listing.id} listing={listing} onChanged={onChanged} />
      ))}
    </div>
  );
}

function MyListingCard({
  listing,
  onChanged,
}: {
  listing: ListingDTO;
  onChanged: () => Promise<void>;
}) {
  const t = useTranslations("tasks");
  const tCard = useTranslations("card");
  const tApply = useTranslations("apply");
  const tRegions = useTranslations("regions");
  const detail = trpc.listing.byId.useQuery({ id: listing.id }, { staleTime: 5_000 });
  const [pending, setPending] = useState<{
    applicationId: string;
    kind: "accept" | "reject";
  } | null>(null);
  const [closing, setClosing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [acceptedOrderId, setAcceptedOrderId] = useState<string | null>(null);

  const accept = trpc.application.accept.useMutation();
  const reject = trpc.application.reject.useMutation();
  const close = trpc.listing.close.useMutation();

  const isJob = listing.type === "ISH_BOR";
  const applications = detail.data?.applications ?? [];

  async function handleAccept(applicationId: string) {
    if (pending) return;
    setPending({ applicationId, kind: "accept" });
    setError(null);
    try {
      const order = await accept.mutateAsync({ applicationId });
      setAcceptedOrderId(order.id);
      await onChanged();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("errorGeneric"));
    } finally {
      setPending(null);
    }
  }

  async function handleReject(applicationId: string) {
    if (pending) return;
    setPending({ applicationId, kind: "reject" });
    setError(null);
    try {
      await reject.mutateAsync({ applicationId });
      await onChanged();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("errorGeneric"));
    } finally {
      setPending(null);
    }
  }

  async function handleClose() {
    if (closing) return;
    setClosing(true);
    setError(null);
    try {
      await close.mutateAsync({ listingId: listing.id });
      await onChanged();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("errorGeneric"));
    } finally {
      setClosing(false);
    }
  }

  return (
    <article className="card p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge kind="listing" status={listing.status} />
            <span className={cn("badge", isJob ? "badge-job" : "badge-swap")}>
              {isJob ? (
                <Briefcase size={12} strokeWidth={2.2} aria-hidden="true" />
              ) : (
                <ArrowLeftRight size={12} strokeWidth={2.2} aria-hidden="true" />
              )}
              {isJob ? tCard("job") : tCard("swap")}
            </span>
          </div>
          <h3 className="mt-2.5 text-title-sm leading-snug font-extrabold tracking-[-0.02em] text-ink">
            <Link
              href={`/listing/${listing.id}`}
              className="inline-flex min-h-6 items-center rounded-sm transition-colors hover:text-accent-ink"
            >
              {listing.title}
            </Link>
          </h3>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            <span className={cn("font-bold", isJob ? "text-ink" : "text-sand-ink")}>
              {isJob && listing.priceTiyin != null ? formatUzs(listing.priceTiyin) : tCard("swapPrice")}
            </span>
            <span aria-hidden="true">·</span>
            <span>{tRegions(listing.region)}</span>
          </p>
        </div>

        {listing.status === "OPEN" ? (
          <button
            type="button"
            onClick={() => void handleClose()}
            disabled={closing}
            className="btn btn-secondary btn-sm"
          >
            {closing ? t("closing") : t("closeListing")}
          </button>
        ) : null}
      </div>

      {acceptedOrderId ? (
        <p className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-accent-50 px-3.5 py-2.5 text-meta font-bold text-accent-ink">
          <CheckCircle2 size={16} strokeWidth={2.2} aria-hidden="true" />
          {tApply("acceptedTitle")}
        </p>
      ) : null}

      <div className="mt-4 border-t border-line pt-4">
        <p className="text-caption font-bold tracking-[0.12em] text-muted uppercase">
          {applications.length > 0
            ? t("listingApplicationsCount", { count: applications.length })
            : t("listingNoApplications")}
        </p>

        {detail.isPending ? (
          <div className="mt-3 space-y-2" aria-busy="true">
            <div className="skeleton h-16 w-full rounded-2xl" />
            <div className="skeleton h-16 w-full rounded-2xl" />
          </div>
        ) : detail.isError ? (
          <button
            type="button"
            onClick={() => void detail.refetch()}
            className="btn btn-ghost btn-sm mt-2"
          >
            <RotateCcw size={14} strokeWidth={2.2} aria-hidden="true" />
            {t("errorGeneric")}
          </button>
        ) : applications.length > 0 ? (
          <div className="mt-3 space-y-2.5">
            {applications.map((application) => {
              const canAct = application.status === "PENDING" && listing.status === "OPEN";
              const isBusy = pending?.applicationId === application.id;
              const effectiveAmount = application.proposedPriceTiyin ?? listing.priceTiyin;
              return (
                <div key={application.id} className="card-soft p-3.5">
                  <div className="flex items-start gap-3">
                    <Avatar
                      name={application.applicant.name}
                      image={application.applicant.image}
                      size={34}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <Link
                          href={`/profile?id=${application.applicant.id}`}
                          className="inline-flex min-h-6 items-center rounded text-sm font-bold text-ink hover:text-accent-ink"
                        >
                          {application.applicant.name}
                        </Link>
                        {application.applicant.isPro ? (
                          <span className="badge badge-success badge-sm">PRO</span>
                        ) : null}
                        <span className="inline-flex items-center gap-1 text-xs text-muted">
                          <Star
                            size={12}
                            strokeWidth={2}
                            aria-hidden="true"
                            className="fill-[var(--star)] text-[var(--star)]"
                          />
                          {formatRating(application.applicant.ratingAvgX10)}
                        </span>
                      </div>
                      <p className="mt-1.5 text-meta leading-relaxed whitespace-pre-line text-ink-2">
                        {application.message}
                      </p>
                      {application.proposedPriceTiyin != null ? (
                        <p className="mt-1.5 text-xs font-bold text-accent-ink">
                          {tCard("offers")}: {formatUzs(application.proposedPriceTiyin)}
                        </p>
                      ) : null}
                    </div>
                    <StatusBadge kind="application" status={application.status} />
                  </div>

                  {canAct ? (
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => void handleAccept(application.id)}
                        disabled={pending !== null}
                        className="btn btn-primary btn-sm flex-1"
                      >
                        <Check size={15} strokeWidth={2.5} aria-hidden="true" />
                        {isBusy && pending?.kind === "accept" ? t("accepting") : t("accept")}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleReject(application.id)}
                        disabled={pending !== null}
                        className="btn btn-danger btn-sm flex-1"
                      >
                        <X size={15} strokeWidth={2.5} aria-hidden="true" />
                        {isBusy && pending?.kind === "reject" ? t("rejecting") : t("reject")}
                      </button>
                    </div>
                  ) : null}

                  {canAct && isJob && effectiveAmount != null ? (
                    <p className="mt-2 text-caption-lg leading-relaxed text-muted">
                      {tApply("escrowAfterAccept", { amount: formatUzs(effectiveAmount) })}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        ) : null}
      </div>

      {error ? (
        <p
          role="alert"
          className="mt-3 rounded-2xl bg-danger-bg px-3.5 py-2.5 text-meta font-semibold text-danger"
        >
          {error}
        </p>
      ) : null}
    </article>
  );
}

/* -------------------------------------------------------------------------- */
/* My applications                                                            */
/* -------------------------------------------------------------------------- */

function MyApplicationsPanel({ onChanged }: { onChanged: () => Promise<void> }) {
  const t = useTranslations("tasks");
  const myApplications = trpc.application.mine.useQuery();

  if (myApplications.isPending) return <PanelSkeleton />;
  if (myApplications.isError) return <PanelError onRetry={() => void myApplications.refetch()} />;
  if (!myApplications.data || myApplications.data.length === 0) {
    return (
      <EmptyState
        icon={Send}
        title={t("applicationsEmptyTitle")}
        desc={t("applicationsEmptyDesc")}
        cta={t("browseFeed")}
        href="/"
      />
    );
  }

  return (
    <div className="space-y-4">
      {myApplications.data.map((application) => (
        <ApplicationCard key={application.id} application={application} onChanged={onChanged} />
      ))}
    </div>
  );
}

function ApplicationCard({
  application,
  onChanged,
}: {
  application: MyApplicationDTO;
  onChanged: () => Promise<void>;
}) {
  const t = useTranslations("tasks");
  const tCard = useTranslations("card");
  const tApply = useTranslations("apply");
  const tRegions = useTranslations("regions");
  const createdLabel = useTimeAgo(application.createdAt);
  const [withdrawing, setWithdrawing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const withdraw = trpc.application.withdraw.useMutation();

  const isJob = application.listing.type === "ISH_BOR";
  const canWithdraw = application.status === "PENDING" && application.listing.status === "OPEN";

  async function handleWithdraw() {
    if (withdrawing) return;
    setWithdrawing(true);
    setError(null);
    try {
      await withdraw.mutateAsync({ applicationId: application.id });
      await onChanged();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : t("errorGeneric"));
    } finally {
      setWithdrawing(false);
    }
  }

  return (
    <article className="card p-5 md:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <StatusBadge kind="application" status={application.status} />
            <span className={cn("badge", isJob ? "badge-job" : "badge-swap")}>
              {isJob ? (
                <Briefcase size={12} strokeWidth={2.2} aria-hidden="true" />
              ) : (
                <ArrowLeftRight size={12} strokeWidth={2.2} aria-hidden="true" />
              )}
              {isJob ? tCard("job") : tCard("swap")}
            </span>
            <span className="badge badge-neutral">{tRegions(application.listing.region)}</span>
          </div>
          <h3 className="mt-2.5 text-title-sm leading-snug font-extrabold tracking-[-0.02em] text-ink">
            <Link
              href={`/listing/${application.listing.id}`}
              className="inline-flex min-h-6 items-center rounded-sm transition-colors hover:text-accent-ink"
            >
              {application.listing.title}
            </Link>
          </h3>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
            <span className="font-semibold text-ink-2">{application.listing.authorName}</span>
            <span aria-hidden="true">·</span>
            <span>
              {isJob && application.listing.priceTiyin != null
                ? formatUzs(application.listing.priceTiyin)
                : tCard("swapPrice")}
            </span>
            <span aria-hidden="true">·</span>
            <span suppressHydrationWarning>{createdLabel}</span>
          </p>
        </div>
        <StatusBadge kind="listing" status={application.listing.status} />
      </div>

      <p className="mt-4 rounded-2xl bg-[color-mix(in_srgb,var(--ink)_5%,transparent)] p-3.5 text-sm leading-relaxed whitespace-pre-line text-ink-2">
        {application.message}
      </p>

      {application.proposedPriceTiyin != null ? (
        <p className="mt-3 flex items-center justify-between gap-3 rounded-xl border border-line bg-surface-soft px-3.5 py-2.5 text-sm">
          <span className="text-muted">{tApply("proposedPrice")}</span>
          <span className="font-extrabold text-ink">
            {formatUzs(application.proposedPriceTiyin)}
          </span>
        </p>
      ) : null}

      {canWithdraw ? (
        <div className="mt-4">
          <button
            type="button"
            onClick={() => void handleWithdraw()}
            disabled={withdrawing}
            className="btn btn-danger btn-sm"
          >
            {withdrawing ? tApply("withdrawing") : t("withdraw")}
          </button>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="error-text">
          {error}
        </p>
      ) : null}
    </article>
  );
}
