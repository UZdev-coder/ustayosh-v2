"use client";

import { ArrowLeftRight, Bookmark, Briefcase, MapPin, Star } from "lucide-react";
import { useTranslations } from "next-intl";
import { Avatar } from "@/components/avatar";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import type { ListingDTO } from "@/lib/dto";
import { formatRating, formatUzs } from "@/lib/money";
import { useTimeAgo } from "@/lib/use-time-ago";

interface ListingCardProps {
  listing: ListingDTO;
  saved: boolean;
  onToggleSave: (id: string) => void;
  index?: number;
}

export function ListingCard({ listing, saved, onToggleSave, index = 0 }: ListingCardProps) {
  const t = useTranslations("card");
  const tCats = useTranslations("categories");
  const tRegions = useTranslations("regions");
  const timeLabel = useTimeAgo(listing.createdAt);

  const isJob = listing.type === "ISH_BOR";
  const offered = listing.skillOffered.filter(Boolean);
  const wanted = listing.skillWanted.filter(Boolean);

  return (
    <article
      className="listing-card fade-in group flex h-full flex-col p-5"
      style={{ animationDelay: `${Math.min(index, 8) * 35}ms` }}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className={cn("badge", isJob ? "badge-job" : "badge-swap")}>
            {isJob ? (
              <Briefcase size={12} strokeWidth={2.2} aria-hidden="true" />
            ) : (
              <ArrowLeftRight size={12} strokeWidth={2.2} aria-hidden="true" />
            )}
            {isJob ? t("job") : t("swap")}
          </span>
          {listing.category ? (
            <span className="badge badge-neutral">{tCats(listing.category)}</span>
          ) : null}
        </div>

        <button
          type="button"
          onClick={() => onToggleSave(listing.id)}
          aria-pressed={saved}
          aria-label={saved ? t("saved") : t("save")}
          className="icon-btn relative z-10 -mr-2 -mt-1 shrink-0"
        >
          <span key={saved ? "on" : "off"} className={cn("grid place-items-center", saved && "bookmark-pop")}>
            <Bookmark
              size={18}
              strokeWidth={2.1}
              aria-hidden="true"
              className={cn(saved ? "fill-accent-ink text-accent-ink" : "text-ink-muted")}
            />
          </span>
        </button>
      </div>

      <h3 className="mt-3 text-title-sm leading-snug font-extrabold tracking-[-0.02em] text-ink">
        <Link
          href={`/listing/${listing.id}`}
          className="inline-flex min-h-6 max-w-full items-center rounded-sm after:absolute after:inset-0 after:rounded-card-lg focus-visible:outline-offset-4"
        >
          {listing.title}
        </Link>
      </h3>

      <p className="mt-2 line-clamp-2 text-body-sm leading-relaxed text-muted">
        {listing.description}
      </p>

      {!isJob && (offered.length > 0 || wanted.length > 0) ? (
        <div className="mt-3.5 space-y-1.5 text-xs">
          {offered.length > 0 ? (
            <div className="flex items-start gap-2">
              <span className="w-label shrink-0 font-bold text-accent-ink">{t("offers")}</span>
              <span className="min-w-0 flex-1 truncate text-ink-2" title={offered.join(", ")}>
                {offered.join(", ")}
              </span>
            </div>
          ) : null}
          {wanted.length > 0 ? (
            <div className="flex items-start gap-2">
              <span className="w-label shrink-0 font-bold text-sand-ink">{t("wants")}</span>
              <span className="min-w-0 flex-1 truncate text-ink-2" title={wanted.join(", ")}>
                {wanted.join(", ")}
              </span>
            </div>
          ) : null}
        </div>
      ) : null}

      <div className="flex-1" />

      <div className="mt-4 flex items-end justify-between gap-3 border-t border-line pt-4">
        <p
          className={cn(
            "text-title leading-none font-extrabold tracking-[-0.02em]",
            isJob ? "text-ink" : "text-sand-ink",
          )}
        >
          {isJob && listing.priceTiyin != null ? formatUzs(listing.priceTiyin) : t("swapPrice")}
        </p>
        <span className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-muted">
          <MapPin size={13} strokeWidth={2.2} aria-hidden="true" />
          {tRegions(listing.region)}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Avatar name={listing.author.name} image={listing.author.image} size={28} />
          <span className="truncate text-meta font-bold text-ink-2">{listing.author.name}</span>
          {listing.author.isPro ? (
            <span className="badge badge-success badge-sm shrink-0">PRO</span>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-1.5 text-xs">
          <span className="inline-flex items-center gap-1 font-bold text-ink-2">
            <Star
              size={13}
              strokeWidth={2}
              aria-hidden="true"
              className="fill-[var(--star)] text-[var(--star)]"
            />
            {listing.author.ratingCount > 0
              ? formatRating(listing.author.ratingAvgX10)
              : t("ratingNew")}
          </span>
          <span aria-hidden="true" className="text-muted">
            ·
          </span>
          <span className="text-muted" suppressHydrationWarning>
            {timeLabel}
          </span>
        </div>
      </div>
    </article>
  );
}
