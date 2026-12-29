"use client";

import { keepPreviousData } from "@tanstack/react-query";
import { RotateCcw, Search, SearchX, TriangleAlert, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import {
  useFeedFilter,
  type FeedCategory,
  type FeedRegion,
  type FeedSort,
  type FeedType,
} from "@/components/feed-filters";
import { ListingCard } from "@/components/listing-card";
import { SegmentedTabs, type SegmentedOption } from "@/components/segmented-tabs";
import { SelectMenu } from "@/components/select-menu";
import { cn } from "@/lib/cn";
import type { ListingFeedResult } from "@/lib/dto";
import { REGION_CODES } from "@/lib/regions";
import { trpc } from "@/lib/trpc";
import { CATEGORIES } from "@/lib/types";
import { useBookmarks } from "@/lib/use-bookmarks";

function FeedSkeleton() {
  const t = useTranslations("feed");
  return (
    <div
      className="mt-7 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3"
      aria-busy="true"
      aria-label={t("loading")}
    >
      {Array.from({ length: 6 }).map((_, index) => (
        <div key={index} className="card flex h-[264px] flex-col gap-3 p-5" aria-hidden="true">
          <div className="flex items-start justify-between">
            <div className="skeleton h-6 w-24" />
            <div className="skeleton h-8 w-8 rounded-full" />
          </div>
          <div className="skeleton mt-1 h-5 w-4/5" />
          <div className="skeleton h-4 w-full" />
          <div className="skeleton h-4 w-2/3" />
          <div className="mt-auto flex items-end justify-between border-t border-line pt-4">
            <div className="skeleton h-6 w-28" />
            <div className="skeleton h-4 w-16" />
          </div>
          <div className="flex items-center justify-between">
            <div className="skeleton h-7 w-32 rounded-full" />
            <div className="skeleton h-4 w-14" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function Feed({ initialFeed }: { initialFeed: ListingFeedResult }) {
  const t = useTranslations("feed");
  const tCats = useTranslations("categories");
  const tRegions = useTranslations("regions");
  const tPost = useTranslations("post");
  const { filter, setType, setRegion, setCategory, setQ, setSort, reset } = useFeedFilter();
  const [debouncedQ, setDebouncedQ] = useState(filter.q);

  useEffect(() => {
    if (filter.q === "") {
      setDebouncedQ("");
      return;
    }
    const handle = window.setTimeout(() => setDebouncedQ(filter.q), 250);
    return () => window.clearTimeout(handle);
  }, [filter.q]);

  const queryInput = useMemo(
    () => ({
      type: filter.type,
      region: filter.region === "" ? undefined : filter.region,
      category: filter.category,
      q: debouncedQ.trim(),
      sort: filter.sort,
    }),
    [filter.type, filter.region, filter.category, filter.sort, debouncedQ],
  );

  const isDefaultKey =
    queryInput.type === "ALL" &&
    queryInput.region === undefined &&
    queryInput.category === "ALL" &&
    queryInput.q === "" &&
    queryInput.sort === "newest";

  const query = trpc.listing.list.useQuery(queryInput, {
    initialData: isDefaultKey ? initialFeed : undefined,
    placeholderData: keepPreviousData,
    staleTime: 15_000,
  });

  const { hydrated, isSaved, toggle } = useBookmarks();
  const items = query.data?.items ?? [];

  const typeOptions: ReadonlyArray<SegmentedOption<FeedType>> = [
    { value: "ALL", label: t("all") },
    { value: "ISH_BOR", label: t("job") },
    { value: "ALMASHUV", label: t("swap") },
  ];

  const categoryOptions: ReadonlyArray<FeedCategory> = ["ALL", ...CATEGORIES];

  const sortOptions: ReadonlyArray<{ value: FeedSort; label: string }> = [
    { value: "newest", label: t("sortNewest") },
    { value: "price_asc", label: t("sortPriceAsc") },
    { value: "price_desc", label: t("sortPriceDesc") },
    { value: "rating", label: t("sortRating") },
  ];

  function resetFilters() {
    setDebouncedQ("");
    reset();
  }

  return (
    <section id="feed" aria-labelledby="feed-title" className="wrap scroll-mt-20 py-12 md:py-16">
      <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="eyebrow">{t("eyebrow")}</p>
          <h2 id="feed-title" className="display mt-3 text-3xl sm:text-4xl lg:text-display">
            {t("title")}
          </h2>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between lg:justify-end lg:gap-4">
          <SegmentedTabs
            options={typeOptions}
            value={filter.type}
            onChange={setType}
            ariaLabel={t("tabsLabel")}
            className="w-full sm:w-auto"
          />
          <p
            className="text-sm font-semibold whitespace-nowrap text-muted"
            aria-live="polite"
            aria-atomic="true"
          >
            {query.data ? t("count", { count: query.data.total }) : t("loading")}
          </p>
        </div>
      </div>

      <div className="mt-6 flex flex-col gap-2.5 lg:flex-row lg:items-center">
        <div className="relative min-w-0 flex-1">
          <Search
            size={17}
            strokeWidth={2.2}
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-ink-muted"
          />
          <input
            type="search"
            value={filter.q}
            onChange={(event) => setQ(event.target.value)}
            placeholder={t("searchPlaceholder")}
            aria-label={t("searchLabel")}
            maxLength={120}
            className="field field-sm field-icon-left field-icon-right"
          />
          {filter.q !== "" ? (
            <button
              type="button"
              onClick={() => setQ("")}
              aria-label={t("clearSearch")}
              className="absolute top-1/2 right-2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full text-ink-muted transition-colors hover:bg-[color-mix(in_srgb,var(--ink)_8%,transparent)] hover:text-ink"
            >
              <X size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
          ) : null}
        </div>

        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:flex lg:items-center">
          <div className="lg:w-44">
            <SelectMenu
              ariaLabel={tPost("categoryLabel")}
              value={filter.category}
              onChange={(value) => setCategory(value as FeedCategory)}
              options={categoryOptions.map((category) => ({
                value: category,
                label: tCats(category),
              }))}
              size="sm"
            />
          </div>
          <div className="lg:w-48">
            <SelectMenu
              ariaLabel={t("regionLabel")}
              value={filter.region}
              onChange={(value) => setRegion(value as FeedRegion)}
              options={[
                { value: "", label: t("allRegions") },
                ...REGION_CODES.map((code) => ({ value: code, label: tRegions(code) })),
              ]}
              size="sm"
            />
          </div>
          <div className="col-span-2 sm:col-span-1 lg:w-48">
            <SelectMenu
              ariaLabel={t("sortLabel")}
              value={filter.sort}
              onChange={(value) => setSort(value as FeedSort)}
              options={sortOptions}
              size="sm"
            />
          </div>
        </div>
      </div>

      {query.isError ? (
        <div className="card-soft fade-in mt-7 flex flex-col items-center px-6 py-14 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-danger-bg text-danger">
            <TriangleAlert size={24} strokeWidth={2} aria-hidden="true" />
          </span>
          <h3 className="mt-4 text-lg font-extrabold tracking-tight">{t("errorTitle")}</h3>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted">{t("errorDesc")}</p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="btn btn-secondary mt-5"
          >
            <RotateCcw size={16} strokeWidth={2.2} aria-hidden="true" />
            {t("retry")}
          </button>
        </div>
      ) : !query.data && query.isPending ? (
        <FeedSkeleton />
      ) : items.length === 0 ? (
        <div className="card-soft fade-in mt-7 flex flex-col items-center px-6 py-14 text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-accent-50 text-accent-ink">
            <SearchX size={24} strokeWidth={2} aria-hidden="true" />
          </span>
          <h3 className="mt-4 text-lg font-extrabold tracking-tight">{t("emptyTitle")}</h3>
          <p className="mt-1 max-w-sm text-sm leading-relaxed text-muted">{t("emptyDesc")}</p>
          <button type="button" onClick={resetFilters} className="btn btn-secondary mt-5">
            <RotateCcw size={16} strokeWidth={2.2} aria-hidden="true" />
            {t("reset")}
          </button>
        </div>
      ) : (
        <div
          className={cn(
            "mt-7 grid grid-cols-1 gap-5 transition-opacity duration-200 md:grid-cols-2 lg:grid-cols-3",
            query.isPlaceholderData && "opacity-60",
          )}
        >
          {items.map((listing, index) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              saved={hydrated && isSaved(listing.id)}
              onToggleSave={toggle}
              index={index}
            />
          ))}
        </div>
      )}
    </section>
  );
}
