"use client";

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import type { Category, FeedFilter, ListingType, Region } from "@/lib/types";

export type FeedType = "ALL" | ListingType;
export type FeedCategory = "ALL" | Category;
export type FeedSort = FeedFilter["sort"];
export type FeedRegion = Region | "";

export interface FeedUiState {
  type: FeedType;
  region: FeedRegion;
  category: FeedCategory;
  q: string;
  sort: FeedSort;
}

export const DEFAULT_FEED_STATE: FeedUiState = {
  type: "ALL",
  region: "",
  category: "ALL",
  q: "",
  sort: "newest",
};

interface FeedFilterContextValue {
  filter: FeedUiState;
  setType: (type: FeedType) => void;
  setRegion: (region: FeedRegion) => void;
  setCategory: (category: FeedCategory) => void;
  setQ: (q: string) => void;
  setSort: (sort: FeedSort) => void;
  reset: () => void;
  hasActiveFilters: boolean;
}

const FeedFilterContext = createContext<FeedFilterContextValue | null>(null);

/**
 * Shared filter state for the hero search, category chips and the feed.
 * Keeping it above all three means filtering never remounts the feed grid.
 */
export function FeedFilterProvider({ children }: { children: ReactNode }) {
  const [filter, setFilter] = useState<FeedUiState>(DEFAULT_FEED_STATE);

  const setType = useCallback((type: FeedType) => setFilter((prev) => ({ ...prev, type })), []);
  const setRegion = useCallback(
    (region: FeedRegion) => setFilter((prev) => ({ ...prev, region })),
    [],
  );
  const setCategory = useCallback(
    (category: FeedCategory) => setFilter((prev) => ({ ...prev, category })),
    [],
  );
  const setQ = useCallback((q: string) => setFilter((prev) => ({ ...prev, q })), []);
  const setSort = useCallback((sort: FeedSort) => setFilter((prev) => ({ ...prev, sort })), []);
  const reset = useCallback(() => setFilter(DEFAULT_FEED_STATE), []);

  const value = useMemo<FeedFilterContextValue>(
    () => ({
      filter,
      setType,
      setRegion,
      setCategory,
      setQ,
      setSort,
      reset,
      hasActiveFilters:
        filter.type !== "ALL" ||
        filter.region !== "" ||
        filter.category !== "ALL" ||
        filter.q.trim() !== "" ||
        filter.sort !== "newest",
    }),
    [filter, setType, setRegion, setCategory, setQ, setSort, reset],
  );

  return <FeedFilterContext.Provider value={value}>{children}</FeedFilterContext.Provider>;
}

export function useFeedFilter(): FeedFilterContextValue {
  const context = useContext(FeedFilterContext);
  if (!context) throw new Error("useFeedFilter must be used within FeedFilterProvider");
  return context;
}
