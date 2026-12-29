"use client";

import {
  ArrowLeftRight,
  BadgeCheck,
  Briefcase,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  FileText,
  Inbox,
  Lock,
  Mail,
  MapPin,
  Pencil,
  ShieldCheck,
  Sparkles,
  Star,
  TriangleAlert,
  Wallet,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Avatar } from "@/components/avatar";
import { SelectMenu } from "@/components/select-menu";
import { Stars } from "@/components/stars";
import { StatusBadge } from "@/components/status-badge";
import { Link, useRouter } from "@/i18n/navigation";
import { cn } from "@/lib/cn";
import type { MeDTO, ProfileDTO } from "@/lib/dto";
import { formatRating, formatUzs } from "@/lib/money";
import { formatDate } from "@/lib/time";
import { trpc } from "@/lib/trpc";
import type { Region, TransactionKind } from "@/lib/types";
import { REGION_CODES } from "@/lib/regions";

function isMe(user: ProfileDTO["user"]): user is MeDTO {
  return "email" in user;
}

function transactionSign(kind: TransactionKind): 1 | -1 {
  return kind === "ESCROW_RELEASE" || kind === "REFUND" ? 1 : -1;
}

export function ProfileView({ profile }: { profile: ProfileDTO }) {
  const t = useTranslations("profile");
  const tCard = useTranslations("card");
  const tRegions = useTranslations("regions");
  const tStatuses = useTranslations("statuses");
  const locale = useLocale();
  const router = useRouter();
  const utils = trpc.useUtils();

  const [user, setUser] = useState(profile.user);
  const [transactions, setTransactions] = useState(profile.transactions);
  const [editing, setEditing] = useState(false);

  const [name, setName] = useState("");
  const [region, setRegion] = useState<Region | "">("");
  const [bio, setBio] = useState("");
  const [image, setImage] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const [proSuccess, setProSuccess] = useState(false);
  const [proError, setProError] = useState<string | null>(null);
  const proKeyRef = useRef<string | null>(null);

  useEffect(() => {
    setUser(profile.user);
    setTransactions(profile.transactions);
  }, [profile.user, profile.transactions]);

  const updateProfile = trpc.auth.updateProfile.useMutation();
  const upgradePro = trpc.auth.upgradePro.useMutation();

  const me = isMe(user) ? user : null;
  const isSelf = profile.isSelf;
  const proActive = Boolean(
    me?.isPro && (!me.proExpiresAt || new Date(me.proExpiresAt).getTime() > Date.now()),
  );

  async function invalidateAll() {
    await Promise.allSettled([
      utils.listing.list.invalidate(),
      utils.listing.my.invalidate(),
      utils.listing.stats.invalidate(),
      utils.application.mine.invalidate(),
      utils.order.mine.invalidate(),
    ]);
    router.refresh();
  }

  function startEditing() {
    if (!me) return;
    setName(me.name);
    setRegion(me.region ?? "");
    setBio(me.bio);
    setImage(me.image ?? "");
    setSaveError(null);
    setSaved(false);
    setEditing(true);
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (updateProfile.isPending) return;
    setSaveError(null);

    const trimmedName = name.trim();
    const trimmedImage = image.trim();
    if (trimmedName.length < 2) {
      setSaveError(t("genericError"));
      return;
    }
    if (
      trimmedImage !== "" &&
      !trimmedImage.startsWith("/") &&
      !trimmedImage.startsWith("http://") &&
      !trimmedImage.startsWith("https://")
    ) {
      setSaveError(t("genericError"));
      return;
    }

    try {
      const updated = await updateProfile.mutateAsync({
        name: trimmedName,
        region: region === "" ? null : region,
        bio: bio.trim(),
        image: trimmedImage === "" ? null : trimmedImage,
      });
      setUser(updated);
      setEditing(false);
      setSaved(true);
      await invalidateAll();
    } catch (error) {
      setSaveError(error instanceof Error && error.message ? error.message : t("genericError"));
    }
  }

  async function handleUpgradePro() {
    if (upgradePro.isPending) return;
    setProError(null);
    if (!proKeyRef.current) proKeyRef.current = crypto.randomUUID();

    try {
      const result = await upgradePro.mutateAsync({ idempotencyKey: proKeyRef.current });
      proKeyRef.current = null;
      setUser(result.user);
      setTransactions((prev) =>
        prev.some((txn) => txn.id === result.transaction.id)
          ? prev
          : [result.transaction, ...prev],
      );
      setProSuccess(true);
      await invalidateAll();
    } catch (error) {
      setProError(error instanceof Error && error.message ? error.message : t("genericError"));
    }
  }

  const stats: Array<{ label: string; value: string; icon: typeof FileText }> = [
    { label: t("statOpenListings"), value: String(profile.stats.openListings), icon: FileText },
    {
      label: t("statAsPerformer"),
      value: String(profile.stats.completedAsPerformer),
      icon: BadgeCheck,
    },
    { label: t("statAsClient"), value: String(profile.stats.completedAsClient), icon: Briefcase },
    { label: t("statActive"), value: String(profile.stats.activeOrders), icon: Clock },
  ];
  if (isSelf) {
    stats.push({
      label: t("statEarned"),
      value: formatUzs(profile.stats.totalEarnedTiyin),
      icon: Wallet,
    });
  }

  return (
    <div className="space-y-6">
      {/* Header / edit card */}
      {editing && me ? (
        <form onSubmit={handleSave} noValidate className="card p-5 sm:p-7">
          <h2 className="text-lg font-extrabold tracking-tight">{t("editTitle")}</h2>

          <div className="mt-5 grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="profile-name" className="label">
                {t("nameLabel")}
              </label>
              <input
                id="profile-name"
                type="text"
                autoComplete="name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="field"
                maxLength={80}
                required
                aria-invalid={Boolean(saveError)}
              />
            </div>
            <div>
              <label htmlFor="profile-region" className="label">
                {t("regionLabel")}
              </label>
              <SelectMenu
                id="profile-region"
                value={region}
                onChange={(value) => setRegion(value as Region | "")}
                options={[
                  { value: "", label: t("regionUnset") },
                  ...REGION_CODES.map((code) => ({ value: code, label: tRegions(code) })),
                ]}
              />
            </div>
          </div>

          <div className="mt-5">
            <label htmlFor="profile-bio" className="label">
              {t("bioLabel")}
            </label>
            <textarea
              id="profile-bio"
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              placeholder={t("bioPlaceholder")}
              className="field"
              rows={4}
              maxLength={600}
            />
          </div>

          <div className="mt-5">
            <label htmlFor="profile-image" className="label">
              {t("imageLabel")}
            </label>
            <input
              id="profile-image"
              type="text"
              value={image}
              onChange={(event) => setImage(event.target.value)}
              placeholder={t("imagePlaceholder")}
              className="field"
              maxLength={300}
              autoComplete="off"
            />
          </div>

          {saveError ? (
            <p
              role="alert"
              className="mt-4 rounded-2xl bg-danger-bg px-4 py-3 text-sm font-semibold text-danger"
            >
              {saveError}
            </p>
          ) : null}

          <div className="mt-6 flex flex-col-reverse gap-2.5 border-t border-line pt-5 sm:flex-row sm:justify-end">
            <button
              type="button"
              onClick={() => {
                setEditing(false);
                setSaveError(null);
              }}
              className="btn btn-ghost"
            >
              {t("cancel")}
            </button>
            <button type="submit" disabled={updateProfile.isPending} className="btn btn-primary">
              {updateProfile.isPending ? t("saving") : t("save")}
            </button>
          </div>
        </form>
      ) : (
        <section className="glass-surface rounded-panel p-6 sm:p-7 md:p-8">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <Avatar
              name={user.name}
              image={user.image}
              size={84}
              className="ring-4 ring-[var(--surface)]"
            />
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-2xl font-extrabold tracking-[-0.03em] text-ink">
                  {user.name}
                </h2>
                {user.isPro ? (
                  <span className="badge badge-success">
                    <BadgeCheck size={12} strokeWidth={2.3} aria-hidden="true" />
                    {t("proBadge")}
                  </span>
                ) : null}
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted">
                <span className="inline-flex items-center gap-1.5 font-bold text-ink-2">
                  <Star
                    size={14}
                    strokeWidth={2}
                    aria-hidden="true"
                    className="fill-[var(--star)] text-[var(--star)]"
                  />
                  {user.ratingCount > 0 ? formatRating(user.ratingAvgX10) : tCard("ratingNew")}
                  <span className="font-medium text-muted">
                    · {tCard("reviews", { count: user.ratingCount })}
                  </span>
                </span>
                {user.region ? (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin size={14} strokeWidth={2.1} aria-hidden="true" />
                    {tRegions(user.region)}
                  </span>
                ) : null}
                {me ? (
                  <span className="inline-flex items-center gap-1.5">
                    <Mail size={14} strokeWidth={2.1} aria-hidden="true" />
                    {me.email}
                  </span>
                ) : null}
              </div>

              <p className="mt-2.5 text-xs text-muted">
                {t("memberSince", { date: formatDate(user.createdAt, locale) })}
              </p>

              {user.bio ? (
                <p className="mt-4 max-w-2xl text-body leading-relaxed text-ink-2">{user.bio}</p>
              ) : null}

              {saved ? (
                <p className="mt-4 inline-flex items-center gap-2 rounded-full bg-accent-50 px-3.5 py-1.5 text-meta font-bold text-accent-ink">
                  <CheckCircle2 size={15} strokeWidth={2.2} aria-hidden="true" />
                  {t("editSuccess")}
                </p>
              ) : null}

              {!isSelf ? (
                <p className="mt-4 max-w-2xl rounded-2xl bg-accent-50 px-4 py-3 text-meta leading-relaxed text-accent-ink">
                  {t("contactNote")}
                </p>
              ) : null}
            </div>

            {isSelf && me ? (
              <div className="flex shrink-0 flex-wrap gap-2 self-start">
                {me.role === "ADMIN" ? (
                  <Link href="/admin" className="btn btn-secondary btn-sm">
                    <ShieldCheck size={14} strokeWidth={2.2} aria-hidden="true" />
                    {t("adminCta")}
                  </Link>
                ) : null}
                <button
                  type="button"
                  onClick={startEditing}
                  className="btn btn-secondary btn-sm"
                >
                  <Pencil size={14} strokeWidth={2.2} aria-hidden="true" />
                  {t("edit")}
                </button>
              </div>
            ) : null}
          </div>
        </section>
      )}

      {/* Stats */}
      <section
        aria-label={t("title")}
        className={cn("grid grid-cols-2 gap-3 sm:grid-cols-3", isSelf && "lg:grid-cols-5")}
      >
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <div key={stat.label} className="card p-4">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent-50 text-accent-ink">
                <Icon size={17} strokeWidth={2} aria-hidden="true" />
              </span>
              <p className="mt-3 text-xl leading-none font-extrabold tracking-[-0.02em] break-words text-ink">
                {stat.value}
              </p>
              <p className="mt-1.5 text-xs leading-snug font-semibold text-muted">{stat.label}</p>
            </div>
          );
        })}
      </section>

      <div
        className={cn(
          isSelf && "grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px] lg:items-start",
          "space-y-6",
          isSelf && "lg:space-y-0",
        )}
      >
        <div className="min-w-0 space-y-6">
          {/* Listings */}
          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold tracking-tight">{t("listingsTitle")}</h2>
              <span className="badge badge-neutral">{profile.listings.length}</span>
            </div>
            {profile.listings.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-line-strong px-4 py-6 text-center text-sm text-muted">
                {t("listingsEmpty")}
              </p>
            ) : (
              <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                {profile.listings.map((listing) => {
                  const isJob = listing.type === "ISH_BOR";
                  return (
                    <li key={listing.id}>
                      <Link
                        href={`/listing/${listing.id}`}
                        className="card-soft block h-full p-4 transition-colors hover:border-[color-mix(in_srgb,var(--emerald)_40%,var(--line))]"
                      >
                        <span className="flex flex-wrap items-center gap-1.5">
                          <StatusBadge kind="listing" status={listing.status} />
                          <span className={cn("badge", isJob ? "badge-job" : "badge-swap")}>
                            {isJob ? (
                              <Briefcase size={12} strokeWidth={2.2} aria-hidden="true" />
                            ) : (
                              <ArrowLeftRight size={12} strokeWidth={2.2} aria-hidden="true" />
                            )}
                            {isJob ? tCard("job") : tCard("swap")}
                          </span>
                        </span>
                        <span className="mt-2.5 block text-body leading-snug font-extrabold tracking-[-0.01em] text-ink">
                          {listing.title}
                        </span>
                        <span className="mt-2 flex items-center justify-between gap-2 text-xs">
                          <span
                            className={cn(
                              "font-extrabold",
                              isJob ? "text-ink" : "text-sand-ink",
                            )}
                          >
                            {isJob && listing.priceTiyin != null
                              ? formatUzs(listing.priceTiyin)
                              : tCard("swapPrice")}
                          </span>
                          <span className="inline-flex items-center gap-1 text-muted">
                            <MapPin size={12} strokeWidth={2.2} aria-hidden="true" />
                            {tRegions(listing.region)}
                          </span>
                        </span>
                        {isSelf && proActive ? (
                          <span className="mt-1.5 flex items-center gap-1 text-xs text-muted">
                            <Eye size={12} strokeWidth={2.2} aria-hidden="true" />
                            {t("viewsCount", { count: listing.viewCount })}
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          {/* Reviews */}
          <section className="card p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold tracking-tight">{t("reviewsTitle")}</h2>
              <span className="badge badge-neutral">
                {t("reviewsCount", { count: profile.reviews.length })}
              </span>
            </div>
            {profile.reviews.length === 0 ? (
              <p className="mt-4 rounded-2xl border border-dashed border-line-strong px-4 py-6 text-center text-sm text-muted">
                {t("reviewsEmpty")}
              </p>
            ) : (
              <ul className="mt-4 space-y-3">
                {profile.reviews.map((review) => (
                  <li key={review.id} className="card-soft p-4">
                    <div className="flex items-start gap-3">
                      <Avatar name={review.author.name} image={review.author.image} size={36} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="text-sm font-extrabold tracking-tight text-ink">
                            {review.author.name}
                          </p>
                          <p className="flex items-center gap-1.5 text-xs">
                            <Stars value={review.rating} size={13} />
                            <span className="font-bold text-ink-2">{review.rating}/5</span>
                          </p>
                        </div>
                        {review.listingTitle ? (
                          <p className="mt-0.5 truncate text-xs text-muted">
                            {review.listingTitle}
                          </p>
                        ) : null}
                        {review.comment ? (
                          <p className="mt-2 text-body-sm leading-relaxed whitespace-pre-line text-ink-2">
                            {review.comment}
                          </p>
                        ) : null}
                        <p className="mt-2 text-caption text-muted">
                          {formatDate(review.createdAt, locale)}
                        </p>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Transactions (self only) */}
          {isSelf ? (
            <section className="card p-5 sm:p-6">
              <h2 className="text-lg font-extrabold tracking-tight">{t("transactionsTitle")}</h2>
              {transactions.length === 0 ? (
                <p className="mt-4 rounded-2xl border border-dashed border-line-strong px-4 py-6 text-center text-sm text-muted">
                  {t("transactionsEmpty")}
                </p>
              ) : (
                <ul className="mt-4 divide-y divide-[var(--line)]">
                  {transactions.map((txn) => {
                    const sign = transactionSign(txn.kind);
                    return (
                      <li key={txn.id} className="flex items-center justify-between gap-3 py-3">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-ink">
                            {tStatuses(`transaction.${txn.kind}`)}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            {formatDate(txn.createdAt, locale)}
                          </p>
                        </div>
                        <p
                          className={cn(
                            "shrink-0 text-sm font-extrabold tabular-nums",
                            sign > 0 ? "text-accent-ink" : "text-ink",
                          )}
                        >
                          {sign > 0 ? "+" : "−"}
                          {formatUzs(txn.amountTiyin)}
                        </p>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          ) : null}
        </div>

        {/* PRO subscription (self only) */}
        {isSelf && me ? (
          <aside className="lg:sticky lg:top-24">
            <section className="glass-surface relative overflow-hidden rounded-panel p-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-14 -right-14 h-40 w-40 rounded-full bg-accent/20 blur-2xl"
              />
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2">
                  <span className="grid h-9 w-9 place-items-center rounded-xl bg-accent-700 text-white">
                    <Sparkles size={17} strokeWidth={2.2} aria-hidden="true" />
                  </span>
                  <h2 className="text-lg font-extrabold tracking-tight">{t("proTitle")}</h2>
                </span>
                <span className="badge badge-success">{t("proBadge")}</span>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-muted">{t("proDesc")}</p>

              <p className="mt-5 text-display-sm leading-none font-extrabold tracking-[-0.03em] text-ink">
                {t("proPrice")}
              </p>

              {proActive && me.proExpiresAt ? (
                <p className="mt-3 inline-flex items-center gap-2 rounded-full bg-accent-50 px-3.5 py-1.5 text-xs font-bold text-accent-ink">
                  <CheckCircle2 size={14} strokeWidth={2.2} aria-hidden="true" />
                  {t("proActive", { date: formatDate(me.proExpiresAt, locale) })}
                </p>
              ) : null}

              <ul className="mt-5 space-y-2.5 text-sm text-ink-2">
                {[t("proPerk1"), t("proPerk2"), t("proPerk3"), t("proPerk4")].map((perk) => (
                  <li key={perk} className="flex items-start gap-2">
                    <Check
                      size={16}
                      strokeWidth={2.6}
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-accent-ink"
                    />
                    <span>{perk}</span>
                  </li>
                ))}
              </ul>

              {proActive && profile.analytics ? (
                <div className="mt-5">
                  <p className="text-xs font-bold tracking-wide text-muted uppercase">
                    {t("analyticsTitle")}
                  </p>
                  <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                    <div className="card-soft p-3.5">
                      <Eye size={16} strokeWidth={2} aria-hidden="true" className="text-accent-ink" />
                      <p className="mt-2 text-xl leading-none font-extrabold tracking-[-0.02em] tabular-nums text-ink">
                        {profile.analytics.listingViews}
                      </p>
                      <p className="mt-1.5 text-xs leading-snug font-semibold text-muted">
                        {t("analyticsViews")}
                      </p>
                    </div>
                    <div className="card-soft p-3.5">
                      <Inbox size={16} strokeWidth={2} aria-hidden="true" className="text-accent-ink" />
                      <p className="mt-2 text-xl leading-none font-extrabold tracking-[-0.02em] tabular-nums text-ink">
                        {profile.analytics.applicationsReceived}
                      </p>
                      <p className="mt-1.5 text-xs leading-snug font-semibold text-muted">
                        {t("analyticsApplications")}
                      </p>
                    </div>
                  </div>
                </div>
              ) : !proActive ? (
                <div className="mt-5 rounded-2xl border border-dashed border-line-strong p-3.5">
                  <p className="flex items-center gap-2 text-meta font-bold text-ink-2">
                    <Lock size={14} strokeWidth={2.2} aria-hidden="true" />
                    {t("analyticsTitle")}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-muted">{t("analyticsLocked")}</p>
                </div>
              ) : null}

              {proSuccess ? (
                <p className="mt-5 flex items-center gap-2 rounded-2xl bg-accent-50 px-3.5 py-2.5 text-meta font-bold text-accent-ink">
                  <CheckCircle2 size={16} strokeWidth={2.2} aria-hidden="true" />
                  {t("proSuccess")}
                </p>
              ) : null}

              {proError ? (
                <p
                  role="alert"
                  className="mt-5 flex items-start gap-2 rounded-2xl bg-danger-bg px-3.5 py-2.5 text-meta font-semibold text-danger"
                >
                  <TriangleAlert size={16} strokeWidth={2.2} aria-hidden="true" className="mt-0.5 shrink-0" />
                  {proError}
                </p>
              ) : null}

              <button
                type="button"
                onClick={() => void handleUpgradePro()}
                disabled={upgradePro.isPending}
                className="btn btn-primary btn-block btn-lg mt-5"
              >
                <Sparkles size={17} strokeWidth={2.2} aria-hidden="true" />
                {upgradePro.isPending ? t("proUpgrading") : t("proCta")}
              </button>
            </section>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
