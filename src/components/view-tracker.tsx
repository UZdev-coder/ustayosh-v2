"use client";

import { useEffect } from "react";
import { trpc } from "@/lib/trpc";

/**
 * Records one listing view per browser session for the PRO analytics counter.
 * Rendered only for non-owners so authors do not inflate their own numbers.
 */
export function ViewTracker({ listingId }: { listingId: string }) {
  const trackView = trpc.listing.trackView.useMutation();
  const mutate = trackView.mutate;

  useEffect(() => {
    const storageKey = `ustayosh_viewed_${listingId}`;
    try {
      if (window.sessionStorage.getItem(storageKey)) return;
      window.sessionStorage.setItem(storageKey, "1");
    } catch {
      // Storage may be unavailable in private contexts; still count the visit.
    }
    mutate({ id: listingId });
  }, [listingId, mutate]);

  return null;
}
