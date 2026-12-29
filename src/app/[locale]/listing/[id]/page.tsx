import {
  ArrowLeft,
  ArrowLeftRight,
  BadgeCheck,
  Briefcase,
  CalendarDays,
  Clock,
  Eye,
  MapPin,
  ShieldCheck,
  Star,
  Tag,
} from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { ApplyPanel } from "@/components/apply-panel";
import { Avatar } from "@/components/avatar";
import { OwnerApplications } from "@/components/owner-applications";
import { StatusBadge } from "@/components/status-badge";
import { ViewTracker } from "@/components/view-tracker";
import { Link } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import { formatRating, formatUzs } from "@/lib/money";
import { formatDate, timeAgoParts } from "@/lib/time";
import { isAppError } from "@/server/errors";
import { getListingDetail } from "@/server/services/listings";
import { getViewer } from "@/server/viewer";

export const dynamic = "force-dynamic";

interface ListingPageParams {
  params: Promise<{ locale: string; id: string }>;
}

export async function generateMetadata({ params }: ListingPageParams) {
  const { id } = await params;
  try {
    const listing = getListingDetail(id, null);
    return {
      title: listing.title,
      description: listing.description.slice(0, 160),
    };
  } catch {
    return { title: "UstaYosh" };
  }
}

export default async function ListingPage({ params }: ListingPageParams) {
  const { locale, id } = await params;
  setRequestLocale(locale);

  const viewer = await getViewer();

  let listing;
  try {
    listing = getListingDetail(id, viewer?.id ?? null);
  } catch (error) {
    if (isAppError(error) && error.code === "NOT_FOUND") notFound();
    throw error;
  }

  const t = await getTranslations("listing");
  const tCard = await getTranslations("card");
  const tCats = await getTranslations("categories");
  const tRegions = await getTranslations("regions");
  const tTime = await getTranslations("time");

  const isJob = listing.type === "ISH_BOR";
  const ago = timeAgoParts(listing.createdAt);
  const agoLabel = ago.key === "justNow" ? tTime("justNow") : tTime(ago.key, { count: ago.count });

  return (
    <div className="wrap py-8 md:py-12">
      {!listing.isOwner ? <ViewTracker listingId={listing.id} /> : null}
      <Link
        href="/"
        className="inline-flex min-h-6 items-center gap-2 rounded-full text-sm font-bold text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft size={16} strokeWidth={2.3} aria-hidden="true" />
        {t("back")}
      </Link>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start lg:gap-8">
        <div className="min-w-0 space-y-5">
          <article className="card p-6 md:p-8">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn("badge", isJob ? "badge-job" : "badge-swap")}>
                {isJob ? (
                  <Briefcase size={12} strokeWidth={2.2} aria-hidden="true" />
                ) : (
                  <ArrowLeftRight size={12} strokeWidth={2.2} aria-hidden="true" />
                )}
                {isJob ? tCard("job") : tCard("swap")}
              </span>
              {listing.category ? (
                <span className="badge badge-neutral">
                  <Tag size={12} strokeWidth={2.2} aria-hidden="true" />
                  {tCats(listing.category)}
                </span>
              ) : null}
              <StatusBadge kind="listing" status={listing.status} />
            </div>

            <h1 className="display mt-4 text-3xl sm:text-[38px] lg:text-display">{listing.title}</h1>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm font-medium text-muted">
              <span className="inline-flex items-center gap-1.5">
                <MapPin size={15} strokeWidth={2.1} aria-hidden="true" />
                {tRegions(listing.region)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Clock size={15} strokeWidth={2.1} aria-hidden="true" />
                {agoLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CalendarDays size={15} strokeWidth={2.1} aria-hidden="true" />
                {formatDate(listing.createdAt, locale)}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Eye size={15} strokeWidth={2.1} aria-hidden="true" />
                {t("views", { count: listing.viewCount })}
              </span>
            </div>

            <div className="mt-6 flex flex-wrap items-end justify-between gap-4 rounded-2xl bg-paper-2 px-5 py-4">
              <div>
                <p className="text-caption font-bold tracking-[0.14em] text-muted uppercase">
                  {t("type")} · {isJob ? tCard("job") : tCard("swap")}
                </p>
                <p
                  className={cn(
                    "mt-1.5 text-display-sm leading-none font-extrabold tracking-[-0.03em]",
                    isJob ? "text-ink" : "text-sand-ink",
                  )}
                >
                  {isJob && listing.priceTiyin != null
                    ? formatUzs(listing.priceTiyin)
                    : tCard("swapPrice")}
                </p>
              </div>
              {isJob ? (
                <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted">
                  <ShieldCheck
                    size={15}
                    strokeWidth={2.2}
                    aria-hidden="true"
                    className="text-accent-ink"
                  />
                  {t("escrowTitle")}
                </p>
              ) : null}
            </div>

            <section className="mt-8">
              <h2 className="text-lg font-extrabold tracking-tight">{t("about")}</h2>
              <p className="mt-3 text-body leading-[1.75] whitespace-pre-line text-ink-2">
                {listing.description}
              </p>
            </section>

            {!isJob ? (
              <div className="mt-8 grid gap-4 sm:grid-cols-2">
                <div className="rounded-2xl bg-accent-50 p-4">
                  <h2 className="text-sm font-extrabold text-accent-ink">{t("offersTitle")}</h2>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {listing.skillOffered.map((skill) => (
                      <li
                        key={skill}
                        className="rounded-full border border-line bg-surface px-3 py-1.5 text-meta font-semibold text-ink-2"
                      >
                        {skill}
                      </li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-2xl bg-sand-50 p-4">
                  <h2 className="text-sm font-extrabold text-sand-ink">{t("wantsTitle")}</h2>
                  <ul className="mt-3 flex flex-wrap gap-1.5">
                    {listing.skillWanted.map((skill) => (
                      <li
                        key={skill}
                        className="rounded-full border border-line bg-surface px-3 py-1.5 text-meta font-semibold text-ink-2"
                      >
                        {skill}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            ) : null}

            <section className="mt-8 border-t border-line pt-6">
              <h2 className="text-lg font-extrabold tracking-tight">{t("detailsTitle")}</h2>
              <dl className="mt-4 grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2">
                <div>
                  <dt className="text-caption font-bold tracking-[0.12em] text-muted uppercase">
                    {t("category")}
                  </dt>
                  <dd className="mt-1 font-semibold text-ink-2">
                    {listing.category ? tCats(listing.category) : "-"}
                  </dd>
                </div>
                <div>
                  <dt className="text-caption font-bold tracking-[0.12em] text-muted uppercase">
                    {t("region")}
                  </dt>
                  <dd className="mt-1 font-semibold text-ink-2">{tRegions(listing.region)}</dd>
                </div>
                <div>
                  <dt className="text-caption font-bold tracking-[0.12em] text-muted uppercase">
                    {t("posted")}
                  </dt>
                  <dd className="mt-1 font-semibold text-ink-2">
                    {formatDate(listing.createdAt, locale)}
                  </dd>
                </div>
                <div>
                  <dt className="text-caption font-bold tracking-[0.12em] text-muted uppercase">
                    {t("type")}
                  </dt>
                  <dd className="mt-1 font-semibold text-ink-2">
                    {isJob ? tCard("job") : tCard("swap")}
                  </dd>
                </div>
              </dl>
            </section>
          </article>

          <section className="card p-6 md:p-7">
            <h2 className="text-caption font-bold tracking-[0.14em] text-muted uppercase">
              {t("author")}
            </h2>
            <div className="mt-4 flex flex-wrap items-start gap-4">
              <Avatar name={listing.author.name} image={listing.author.image} size={56} />
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-lg font-extrabold tracking-tight text-ink">
                    {listing.author.name}
                  </p>
                  {listing.author.isPro ? (
                    <span className="badge badge-success">
                      <BadgeCheck size={12} strokeWidth={2.2} aria-hidden="true" />
                      PRO
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
                  <span className="inline-flex items-center gap-1 font-bold text-ink-2">
                    <Star
                      size={13}
                      strokeWidth={2}
                      aria-hidden="true"
                      className="fill-[var(--star)] text-[var(--star)]"
                    />
                    {listing.author.ratingCount > 0
                      ? formatRating(listing.author.ratingAvgX10)
                      : tCard("ratingNew")}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{tCard("reviews", { count: listing.author.ratingCount })}</span>
                  {listing.author.region ? (
                    <>
                      <span aria-hidden="true">·</span>
                      <span>{tRegions(listing.author.region)}</span>
                    </>
                  ) : null}
                </p>
                {listing.author.bio ? (
                  <p className="mt-3 text-sm leading-relaxed text-ink-2">{listing.author.bio}</p>
                ) : null}
                <p className="mt-3 text-xs text-muted">
                  {t("memberSince", { date: formatDate(listing.author.createdAt, locale) })}
                </p>
              </div>
            </div>
            <div className="mt-5">
              <Link href={`/profile?id=${listing.author.id}`} className="btn btn-secondary btn-sm">
                {t("viewProfile")}
              </Link>
            </div>
          </section>

          {isJob ? (
            <section className="glass-surface flex items-start gap-4 rounded-card p-5 md:p-6">
              <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-accent-700 text-white">
                <ShieldCheck size={22} strokeWidth={2} aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-base font-extrabold tracking-tight">{t("escrowTitle")}</h2>
                <p className="mt-1.5 text-sm leading-relaxed text-muted">{t("escrowDesc")}</p>
              </div>
            </section>
          ) : null}
        </div>

        <aside className="space-y-4 lg:sticky lg:top-24">
          {listing.isOwner ? (
            <OwnerApplications listing={listing} />
          ) : (
            <ApplyPanel listing={listing} isLoggedIn={Boolean(viewer)} />
          )}
        </aside>
      </div>
    </div>
  );
}
