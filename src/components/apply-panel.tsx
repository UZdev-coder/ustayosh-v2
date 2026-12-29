"use client";

import { CheckCircle2, Lock, Send, ShieldCheck, Undo2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { StatusBadge } from "@/components/status-badge";
import { Link, useRouter } from "@/i18n/navigation";
import type { ListingDetailDTO } from "@/lib/dto";
import { formatUzs, somToTiyin } from "@/lib/money";
import { trpc } from "@/lib/trpc";
import { useTimeAgo } from "@/lib/use-time-ago";

interface ApplyPanelProps {
  listing: ListingDetailDTO;
  isLoggedIn: boolean;
}

/** Right-hand panel on a listing page: apply form, own application, or login gate. */
export function ApplyPanel({ listing, isLoggedIn }: ApplyPanelProps) {
  const t = useTranslations("apply");
  const tListing = useTranslations("listing");
  const router = useRouter();
  const utils = trpc.useUtils();

  const [message, setMessage] = useState("");
  const [priceInput, setPriceInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [withdrawError, setWithdrawError] = useState<string | null>(null);

  const application = listing.viewerApplication;
  const applicationTime = useTimeAgo(application?.createdAt ?? listing.createdAt);

  const create = trpc.application.create.useMutation({
    onSuccess: async () => {
      setSubmitted(true);
      setError(null);
      await Promise.allSettled([
        utils.application.mine.invalidate(),
        utils.listing.list.invalidate(),
      ]);
      router.refresh();
    },
    onError: (err) => setError(err.message || t("errorGeneric")),
  });

  const withdraw = trpc.application.withdraw.useMutation({
    onSuccess: async () => {
      setWithdrawError(null);
      await Promise.allSettled([
        utils.application.mine.invalidate(),
        utils.listing.list.invalidate(),
      ]);
      router.refresh();
    },
    onError: (err) => setWithdrawError(err.message || t("errorGeneric")),
  });

  const isJob = listing.type === "ISH_BOR";
  const loginHref = `/login?next=${encodeURIComponent(`/listing/${listing.id}`)}`;

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmed = message.trim();
    if (trimmed.length < 5) {
      setError(t("errorGeneric"));
      return;
    }

    let proposedPriceTiyin: number | null = null;
    if (isJob && priceInput.trim() !== "") {
      const normalized = priceInput.replace(/[\s\u00A0]/g, "");
      const som = Number(normalized);
      if (!Number.isFinite(som) || som <= 0 || !Number.isInteger(som)) {
        setError(t("errorGeneric"));
        return;
      }
      proposedPriceTiyin = somToTiyin(som);
    }

    create.mutate({ listingId: listing.id, message: trimmed, proposedPriceTiyin });
  }

  if (submitted) {
    return (
      <div className="glass-surface fade-in rounded-card p-6">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-50 text-accent-ink">
          <CheckCircle2 size={24} strokeWidth={2} aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-xl font-extrabold tracking-tight">{t("successTitle")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">{t("successDesc")}</p>
        <Link href="/tasks" className="btn btn-primary btn-block mt-5">
          {t("goToTasks")}
        </Link>
      </div>
    );
  }

  if (listing.status !== "OPEN") {
    return (
      <div className="card p-6">
        <StatusBadge kind="listing" status={listing.status} />
        <h2 className="mt-3 text-lg font-extrabold tracking-tight">{tListing("closedTitle")}</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-muted">{tListing("closedDesc")}</p>
      </div>
    );
  }

  if (!isLoggedIn) {
    return (
      <div className="glass-surface rounded-card p-6">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-accent-50 text-accent-ink">
          <Lock size={22} strokeWidth={2} aria-hidden="true" />
        </span>
        <h2 className="mt-4 text-xl font-extrabold tracking-tight">{t("loginRequiredTitle")}</h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">{t("loginRequiredDesc")}</p>
        <Link href={loginHref} className="btn btn-primary btn-block btn-lg mt-5">
          {t("loginCta")}
        </Link>
      </div>
    );
  }

  if (application) {
    return (
      <div className="glass-surface rounded-card p-6">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-lg font-extrabold tracking-tight">{t("yourApplication")}</h2>
          <StatusBadge kind="application" status={application.status} />
        </div>
        <p className="mt-4 rounded-2xl bg-[color-mix(in_srgb,var(--ink)_5%,transparent)] p-3.5 text-sm leading-relaxed whitespace-pre-line text-ink-2">
          {application.message}
        </p>
        <dl className="mt-4 space-y-2 text-sm">
          {isJob ? (
            <div className="flex justify-between gap-3">
              <dt className="text-muted">{t("proposedPrice")}</dt>
              <dd className="font-bold text-ink">
                {application.proposedPriceTiyin != null
                  ? formatUzs(application.proposedPriceTiyin)
                  : t("noPrice")}
              </dd>
            </div>
          ) : null}
          <div className="flex justify-between gap-3">
            <dt className="text-muted">{tListing("posted")}</dt>
            <dd className="font-semibold text-ink-2" suppressHydrationWarning>
              {applicationTime}
            </dd>
          </div>
        </dl>

        {application.status === "PENDING" ? (
          <>
            <button
              type="button"
              disabled={withdraw.isPending}
              onClick={() => withdraw.mutate({ applicationId: application.id })}
              className="btn btn-danger btn-block mt-5"
            >
              <Undo2 size={16} strokeWidth={2.2} aria-hidden="true" />
              {withdraw.isPending ? t("withdrawing") : t("withdraw")}
            </button>
            {withdrawError ? (
              <p role="alert" className="error-text">
                {withdrawError}
              </p>
            ) : null}
          </>
        ) : application.status === "ACCEPTED" ? (
          <Link href="/tasks" className="btn btn-secondary btn-block mt-5">
            {t("goToTasks")}
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="glass-surface rounded-card p-6">
      <div className="flex items-start gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-accent-50 text-accent-ink">
          <Send size={20} strokeWidth={2} aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-lg font-extrabold tracking-tight">{t("title")}</h2>
          <p className="mt-1 text-sm leading-relaxed text-muted">
            {isJob ? t("forJob") : t("forSwap")}
          </p>
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor="apply-message" className="label">
          {t("messageLabel")}
        </label>
        <textarea
          id="apply-message"
          value={message}
          onChange={(event) => setMessage(event.target.value)}
          placeholder={t("messagePlaceholder")}
          className="field"
          rows={4}
          minLength={5}
          maxLength={2000}
          required
          aria-invalid={Boolean(error) && message.trim().length < 5}
        />
      </div>

      {isJob ? (
        <div className="mt-4">
          <label htmlFor="apply-price" className="label">
            {t("priceLabel")}
          </label>
          <input
            id="apply-price"
            type="text"
            inputMode="numeric"
            autoComplete="off"
            value={priceInput}
            onChange={(event) => setPriceInput(event.target.value)}
            placeholder={t("pricePlaceholder")}
            className="field"
          />
          <p className="hint">{t("priceHint")}</p>
        </div>
      ) : null}

      {error ? (
        <p role="alert" className="error-text">
          {error}
        </p>
      ) : null}

      <button
        type="submit"
        disabled={create.isPending}
        className="btn btn-primary btn-block btn-lg mt-5"
      >
        <Send size={16} strokeWidth={2.2} aria-hidden="true" />
        {create.isPending ? t("submitting") : t("submit")}
      </button>

      {isJob ? (
        <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted">
          <ShieldCheck
            size={15}
            strokeWidth={2.2}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-accent-ink"
          />
          {listing.priceTiyin != null
            ? t("escrowAfterAccept", { amount: formatUzs(listing.priceTiyin) })
            : tListing("escrowDesc")}
        </p>
      ) : (
        <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-muted">
          <ShieldCheck
            size={15}
            strokeWidth={2.2}
            aria-hidden="true"
            className="mt-0.5 shrink-0 text-accent-ink"
          />
          {t("swapAfterAccept")}
        </p>
      )}
    </form>
  );
}
