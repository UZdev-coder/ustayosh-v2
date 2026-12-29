"use client";

import { Check, CheckCircle2, Star, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Avatar } from "@/components/avatar";
import { StatusBadge } from "@/components/status-badge";
import { Link, useRouter } from "@/i18n/navigation";
import type { ListingDetailDTO } from "@/lib/dto";
import { formatRating, formatUzs } from "@/lib/money";
import { trpc } from "@/lib/trpc";
import { useTimeAgo } from "@/lib/use-time-ago";

/** Owner-side panel: incoming applications with accept / reject actions. */
export function OwnerApplications({ listing }: { listing: ListingDetailDTO }) {
  const t = useTranslations("apply");
  const tListing = useTranslations("listing");
  const router = useRouter();
  const utils = trpc.useUtils();

  const [acceptedOrderId, setAcceptedOrderId] = useState<string | null>(null);
  const [pending, setPending] = useState<{ id: string; kind: "accept" | "reject" } | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function afterChange() {
    await Promise.allSettled([
      utils.application.mine.invalidate(),
      utils.listing.my.invalidate(),
      utils.listing.list.invalidate(),
      utils.order.mine.invalidate(),
    ]);
    router.refresh();
  }

  const accept = trpc.application.accept.useMutation({
    onMutate: ({ applicationId }) => {
      setPending({ id: applicationId, kind: "accept" });
      setError(null);
    },
    onSuccess: async (order) => {
      setAcceptedOrderId(order.id);
      setPending(null);
      await afterChange();
    },
    onError: (err) => {
      setPending(null);
      setError(err.message || t("errorGeneric"));
    },
  });

  const reject = trpc.application.reject.useMutation({
    onMutate: ({ applicationId }) => {
      setPending({ id: applicationId, kind: "reject" });
      setError(null);
    },
    onSuccess: async () => {
      setPending(null);
      await afterChange();
    },
    onError: (err) => {
      setPending(null);
      setError(err.message || t("errorGeneric"));
    },
  });

  return (
    <div className="glass-surface rounded-card p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="eyebrow">{tListing("ownerBadge")}</p>
          <h2 className="mt-2.5 text-lg font-extrabold tracking-tight">{t("applicantsTitle")}</h2>
        </div>
        <span className="badge badge-neutral">
          {t("applicantsCount", { count: listing.applications.length })}
        </span>
      </div>

      <p className="mt-4 rounded-2xl bg-accent-50 p-3.5 text-meta leading-relaxed text-accent-ink">
        {t("ownerCannot")}
      </p>

      {listing.applications.some((application) => application.applicant.isPro) ? (
        <p className="mt-3 text-xs font-semibold text-muted">{t("priorityNote")}</p>
      ) : null}

      {acceptedOrderId ? (
        <div className="fade-in mt-4 rounded-2xl border border-[color-mix(in_srgb,var(--emerald)_35%,transparent)] bg-accent-50 p-4">
          <p className="flex items-center gap-2 text-sm font-extrabold text-accent-ink">
            <CheckCircle2 size={17} strokeWidth={2.2} aria-hidden="true" />
            {t("acceptedTitle")}
          </p>
          <p className="mt-1.5 text-meta leading-relaxed text-accent-ink">{t("acceptedDesc")}</p>
          <Link href="/tasks" className="btn btn-primary btn-sm mt-3">
            {t("goToTasks")}
          </Link>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="error-text">
          {error}
        </p>
      ) : null}

      <div className="mt-4 space-y-3">
        {listing.applications.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-line-strong px-4 py-6 text-center text-sm leading-relaxed text-muted">
            {t("applicantsEmpty")}
          </p>
        ) : (
          listing.applications.map((application) => (
            <ApplicationCard
              key={application.id}
              application={application}
              listing={listing}
              pending={pending}
              onAccept={(id) => accept.mutate({ applicationId: id })}
              onReject={(id) => reject.mutate({ applicationId: id })}
            />
          ))
        )}
      </div>
    </div>
  );
}

interface ApplicationCardProps {
  application: ListingDetailDTO["applications"][number];
  listing: ListingDetailDTO;
  pending: { id: string; kind: "accept" | "reject" } | null;
  onAccept: (id: string) => void;
  onReject: (id: string) => void;
}

function ApplicationCard({ application, listing, pending, onAccept, onReject }: ApplicationCardProps) {
  const t = useTranslations("apply");
  const tCard = useTranslations("card");
  const timeLabel = useTimeAgo(application.createdAt);

  const isBusy = pending?.id === application.id;
  const canAct = application.status === "PENDING" && listing.status === "OPEN";
  const effectiveAmount = application.proposedPriceTiyin ?? listing.priceTiyin;

  return (
    <article className="card-soft p-4">
      <div className="flex items-start gap-3">
        <Avatar name={application.applicant.name} image={application.applicant.image} size={38} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Link
              href={`/profile?id=${application.applicant.id}`}
              className="inline-flex min-h-6 items-center rounded text-sm font-extrabold tracking-[-0.01em] text-ink transition-colors hover:text-accent-ink"
            >
              {application.applicant.name}
            </Link>
            {application.applicant.isPro ? (
              <span className="badge badge-success badge-sm">PRO</span>
            ) : null}
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted">
            <span className="inline-flex items-center gap-1 font-bold text-ink-2">
              <Star
                size={12}
                strokeWidth={2}
                aria-hidden="true"
                className="fill-[var(--star)] text-[var(--star)]"
              />
              {formatRating(application.applicant.ratingAvgX10)}
            </span>
            <span aria-hidden="true">·</span>
            <span>{tCard("reviews", { count: application.applicant.ratingCount })}</span>
            <span aria-hidden="true">·</span>
            <span suppressHydrationWarning>{timeLabel}</span>
          </p>
        </div>
        <StatusBadge kind="application" status={application.status} />
      </div>

      <p className="mt-3 text-body-sm leading-relaxed whitespace-pre-line text-ink-2">
        {application.message}
      </p>

      {application.proposedPriceTiyin != null ? (
        <p className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-[color-mix(in_srgb,var(--ink)_5%,transparent)] px-3 py-2 text-xs">
          <span className="text-muted">{t("proposedPrice")}</span>
          <span className="font-extrabold text-ink">{formatUzs(application.proposedPriceTiyin)}</span>
        </p>
      ) : null}

      {canAct ? (
        <>
          <p className="mt-3 text-xs leading-relaxed text-muted">
            {listing.type === "ISH_BOR" && effectiveAmount != null
              ? t("escrowAfterAccept", { amount: formatUzs(effectiveAmount) })
              : t("swapAfterAccept")}
          </p>
          <div className="mt-3 flex gap-2">
            <button
              type="button"
              disabled={pending !== null}
              onClick={() => onAccept(application.id)}
              className="btn btn-primary btn-sm flex-1"
            >
              <Check size={15} strokeWidth={2.5} aria-hidden="true" />
              {isBusy && pending?.kind === "accept" ? t("accepting") : t("accept")}
            </button>
            <button
              type="button"
              disabled={pending !== null}
              onClick={() => onReject(application.id)}
              className="btn btn-danger btn-sm flex-1"
            >
              <X size={15} strokeWidth={2.5} aria-hidden="true" />
              {isBusy && pending?.kind === "reject" ? t("rejecting") : t("reject")}
            </button>
          </div>
        </>
      ) : null}
    </article>
  );
}
