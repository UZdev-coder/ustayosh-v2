"use client";

import { useTranslations } from "next-intl";
import { timeAgoParts } from "./time";

/** Localized "time ago" label for an ISO timestamp. */
export function useTimeAgo(iso: string): string {
  const t = useTranslations("time");
  const { key, count } = timeAgoParts(iso);
  if (key === "justNow") return t("justNow");
  return t(key, { count });
}
