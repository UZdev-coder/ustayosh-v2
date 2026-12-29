"use client";

import { ArrowRight, ChevronDown, MapPin, Search, ShieldCheck, Star, X } from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { useState, type FormEvent, type PointerEvent } from "react";
import { Avatar } from "@/components/avatar";
import { useFeedFilter, type FeedRegion } from "@/components/feed-filters";
import { SelectMenu } from "@/components/select-menu";
import { Stars } from "@/components/stars";
import { cn } from "@/lib/cn";
import { REGION_CODES } from "@/lib/regions";

type HudCardId = "escrow" | "job" | "person";

const SOCIAL_AVATARS = [
  "/photos/avatar-malika.webp",
  "/photos/avatar-dilshod.webp",
  "/photos/avatar-zilola.webp",
];

export function Hero() {
  const t = useTranslations("hero");
  const tRegions = useTranslations("regions");
  const tCommon = useTranslations("common");
  const { filter, setQ, setRegion } = useFeedFilter();

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    document.getElementById("feed")?.scrollIntoView({ block: "start" });
  }

  return (
    <section className="hero-backdrop overflow-x-clip">
      <div className="wrap grid items-center gap-10 pt-10 pb-12 lg:grid-cols-[1.04fr_0.96fr] lg:gap-12 lg:pt-16 lg:pb-20">
        <div className="min-w-0">
          <p className="eyebrow">{t("status")}</p>
          <h1 className="display mt-5 text-display sm:text-6xl xl:text-display-xl">
            {t("headline1")}
            <br />
            <span className="accent-serif text-accent-ink">{t("headline2")}</span>
          </h1>
          <p className="mt-5 max-w-xl text-body leading-relaxed text-muted sm:text-base">
            {t("subtitle")}
          </p>

          <form
            role="search"
            onSubmit={handleSubmit}
            className="glass-surface mt-7 rounded-card p-2.5 sm:p-3"
          >
            <div className="flex flex-col gap-2 lg:flex-row lg:items-center">
              <div className="flex min-w-0 flex-1 items-center gap-2.5 rounded-2xl border border-line bg-surface px-3.5 py-2 focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--focus)]">
                <Search size={18} strokeWidth={2.1} className="shrink-0 text-ink-muted" aria-hidden="true" />
                <input
                  type="search"
                  value={filter.q}
                  onChange={(event) => setQ(event.target.value)}
                  placeholder={t("searchPlaceholder")}
                  aria-label={t("searchPlaceholder")}
                  maxLength={120}
                  enterKeyHint="search"
                  className="min-w-0 flex-1 bg-transparent py-1.5 text-sm font-medium text-ink outline-none placeholder:text-muted"
                />
                {filter.q !== "" ? (
                  <button
                    type="button"
                    onClick={() => setQ("")}
                    aria-label={tCommon("close")}
                    className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-ink-muted transition-colors hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] hover:text-ink"
                  >
                    <X size={15} strokeWidth={2.2} aria-hidden="true" />
                  </button>
                ) : null}
              </div>

              <div className="flex items-center gap-2">
                <SelectMenu
                  value={filter.region}
                  onChange={(value) => setRegion(value as FeedRegion)}
                  ariaLabel={t("cityLabel")}
                  variant="hero"
                  icon={<MapPin size={16} strokeWidth={2.1} aria-hidden="true" />}
                  options={[
                    { value: "", label: t("cityPlaceholder") },
                    ...REGION_CODES.map((code) => ({ value: code, label: tRegions(code) })),
                  ]}
                  className="min-w-0 flex-1 lg:w-52 lg:flex-none"
                />
                <button type="submit" className="btn btn-primary shrink-0">
                  {t("search")}
                  <ArrowRight size={16} strokeWidth={2.3} aria-hidden="true" />
                </button>
              </div>
            </div>
          </form>

          <div
            role="group"
            aria-label={t("socialAria")}
            className="mt-7 flex flex-wrap items-center gap-x-4 gap-y-2"
          >
            <div className="flex -space-x-2.5" aria-hidden="true">
              {SOCIAL_AVATARS.map((src) => (
                <Image
                  key={src}
                  src={src}
                  alt=""
                  width={34}
                  height={34}
                  unoptimized
                  className="size-pin rounded-full border-2 border-[var(--paper)] object-cover"
                />
              ))}
            </div>
            <div className="text-meta leading-tight">
              <span className="flex items-center gap-1.5 font-extrabold text-ink">
                <Stars value={5} size={13} />
                {t("socialRating")}
              </span>
              <span className="mt-1 block text-muted">{t("socialProof")}</span>
            </div>
          </div>
        </div>

        <HeroVisual />
      </div>
    </section>
  );
}

function HeroVisual() {
  const t = useTranslations("hud");
  const [active, setActive] = useState<HudCardId | null>(null);

  function toggle(card: HudCardId) {
    setActive((current) => (current === card ? null : card));
  }

  function handleSheen(event: PointerEvent<HTMLButtonElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty("--mx", `${event.clientX - rect.left}px`);
    event.currentTarget.style.setProperty("--my", `${event.clientY - rect.top}px`);
  }

  const sheen = { onPointerMove: handleSheen };

  return (
    <div className="relative min-w-0">
      <div aria-hidden="true" className="pointer-events-none absolute -inset-8 -z-10">
        <div className="absolute top-4 right-2 h-64 w-64 rounded-full bg-accent/25 blur-3xl" />
        <div className="absolute bottom-8 left-2 h-52 w-52 rounded-full bg-sand-glow/25 blur-3xl" />
      </div>

      <div className="relative lg:pl-12">
        <div className="relative aspect-[4/3] overflow-hidden rounded-media border border-white/60 shadow-[0_36px_70px_-34px_rgba(14,26,21,0.5)] sm:aspect-[16/10] lg:aspect-[4/3.6]">
          <Image
            src="/photos/hero-main.webp"
            alt={t("imageAlt")}
            fill
            priority
            sizes={"(min-width: 1024px) 46vw, 100vw" /* ds-allow-hardcode: HTML sizes media condition */}
            className="object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-ink/55 via-ink/5 to-transparent"
          />
          <div className="absolute top-4 right-4 hidden flex-wrap items-center justify-end gap-2 sm:flex">
            <span className="glass-pill px-3.5 py-2 text-xs font-bold text-ink">
              <span className="live-dot" aria-hidden="true" />
              {t("escrowLabel")}
            </span>
            <span className="glass-pill px-3.5 py-2 text-xs font-bold text-ink">
              {t("escrowAmount")}
            </span>
          </div>
        </div>

        <div className="absolute -bottom-6 -left-1 hidden w-40 overflow-hidden rounded-2xl border-[length:var(--frame-width)] border-[var(--surface)] shadow-[0_22px_40px_-18px_rgba(14,26,21,0.5)] sm:block lg:-left-5 lg:w-44">
          <div className="relative aspect-[4/3]">
            <Image
              src="/photos/hero-side.webp"
              alt={t("imageSideAlt")}
              fill
              sizes={"180px" /* ds-allow-hardcode: fixed HUD thumbnail width */}
              className="object-cover"
            />
          </div>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:mt-0 lg:block">
        {/* Escrow HUD card */}
        <button
          type="button"
          aria-pressed={active === "escrow"}
          onClick={() => toggle("escrow")}
          {...sheen}
          className="hud-card w-full p-4 lg:absolute lg:top-6 lg:-left-2 lg:w-hud"
        >
          <span className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-2 text-caption font-bold tracking-[0.14em] text-muted uppercase">
              <ShieldCheck size={15} strokeWidth={2.2} className="text-accent-ink" aria-hidden="true" />
              {t("escrowLabel")}
            </span>
            <span className="live-dot" aria-hidden="true" />
          </span>
          <span className="mt-2 block text-stat leading-none font-extrabold tracking-[-0.03em] text-ink">
            {t("escrowAmount")}
          </span>
          <span className="mt-1.5 block text-xs text-muted">{t("escrowNote")}</span>
          <span className="mt-3 flex items-center gap-1 text-caption font-bold text-accent-ink">
            {active === "escrow" ? t("inspected") : t("inspect")}
            <ChevronDown
              size={13}
              strokeWidth={2.4}
              aria-hidden="true"
              className={cn("transition-transform duration-200", active === "escrow" && "rotate-180")}
            />
          </span>
          <span className="hud-detail" aria-hidden={active !== "escrow"}>
            <span className="block overflow-hidden">
              <span className="block pt-2.5 text-xs leading-relaxed text-ink-2">
                {t("escrowDetail")}
              </span>
            </span>
          </span>
        </button>

        {/* Job HUD card */}
        <button
          type="button"
          aria-pressed={active === "job"}
          onClick={() => toggle("job")}
          {...sheen}
          className="hud-card w-full p-4 lg:absolute lg:top-[39%] lg:left-6 lg:w-hud-wide"
        >
          <span className="flex items-center justify-between gap-2">
            <span className="badge badge-job badge-sm">{t("jobBadge")}</span>
            <span className="text-caption font-semibold text-muted">{t("jobNote")}</span>
          </span>
          <span className="mt-2 block text-body leading-snug font-extrabold tracking-[-0.02em] text-ink">
            {t("jobTitle")}
          </span>
          <span className="mt-1 flex items-center justify-between gap-2">
            <span className="text-title-lg leading-none font-extrabold tracking-[-0.03em] whitespace-nowrap text-accent-ink">
              {t("jobPrice")}
            </span>
            <span className="flex shrink-0 items-center gap-1 text-caption font-bold whitespace-nowrap text-accent-ink">
              {active === "job" ? t("inspected") : t("inspect")}
              <ChevronDown
                size={13}
                strokeWidth={2.4}
                aria-hidden="true"
                className={cn("transition-transform duration-200", active === "job" && "rotate-180")}
              />
            </span>
          </span>
          <span className="hud-detail" aria-hidden={active !== "job"}>
            <span className="block overflow-hidden">
              <span className="block pt-2.5 text-xs leading-relaxed text-ink-2">{t("jobDetail")}</span>
            </span>
          </span>
        </button>

        {/* Person HUD card */}
        <button
          type="button"
          aria-pressed={active === "person"}
          onClick={() => toggle("person")}
          {...sheen}
          className="hud-card hidden w-full p-4 sm:block lg:absolute lg:right-2 lg:-bottom-5 lg:w-hud"
        >
          <span className="flex items-center gap-3">
            <Avatar name={t("personName")} image="/photos/avatar-jasur.webp" size={38} />
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5">
                <span className="truncate text-sm font-extrabold tracking-[-0.01em] text-ink">
                  {t("personName")}
                </span>
                <span className="badge badge-success badge-sm shrink-0">PRO</span>
              </span>
              <span className="mt-0.5 block truncate text-xs text-muted">{t("personRole")}</span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 text-meta font-extrabold text-ink">
              <Star
                size={13}
                strokeWidth={2}
                aria-hidden="true"
                className="fill-[var(--star)] text-[var(--star)]"
              />
              {t("personRating")}
            </span>
          </span>
          <span className="mt-2.5 flex items-center justify-end gap-1 text-caption font-bold text-accent-ink">
            {active === "person" ? t("inspected") : t("inspect")}
            <ChevronDown
              size={13}
              strokeWidth={2.4}
              aria-hidden="true"
              className={cn("transition-transform duration-200", active === "person" && "rotate-180")}
            />
          </span>
          <span className="hud-detail" aria-hidden={active !== "person"}>
            <span className="block overflow-hidden">
              <span className="block pt-2 text-xs leading-relaxed text-ink-2">
                {t("personDetail")}
              </span>
            </span>
          </span>
        </button>
      </div>
    </div>
  );
}
