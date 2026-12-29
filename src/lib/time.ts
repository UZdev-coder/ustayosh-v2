export type TimeAgoKey = "justNow" | "minutes" | "hours" | "days";

export interface TimeAgoParts {
  key: TimeAgoKey;
  count: number;
}

/** Split "time ago" into a translation key + count. */
export function timeAgoParts(iso: string, now: number = Date.now()): TimeAgoParts {
  const diff = Math.max(0, now - new Date(iso).getTime());
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return { key: "justNow", count: 0 };
  if (minutes < 60) return { key: "minutes", count: minutes };
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { key: "hours", count: hours };
  return { key: "days", count: Math.floor(hours / 24) };
}

/*
 * Deterministic date formatting for Uzbekistan (UTC+5).
 *
 * We intentionally do not rely on Intl.DateTimeFormat for Uzbek Latin/Cyrillic
 * month names: Node's full-icu and browser ICU builds disagree on them, which
 * caused React hydration mismatches (and wrong output in some browsers).
 */
const TASHKENT_OFFSET_MS = 5 * 60 * 60 * 1000;

const MONTHS_LONG: Record<string, readonly string[]> = {
  "uz-Latn": [
    "yanvar",
    "fevral",
    "mart",
    "aprel",
    "may",
    "iyun",
    "iyul",
    "avgust",
    "sentyabr",
    "oktyabr",
    "noyabr",
    "dekabr",
  ],
  "uz-Cyrl": [
    "январ",
    "феврал",
    "март",
    "апрел",
    "май",
    "июн",
    "июл",
    "август",
    "сентябр",
    "октябр",
    "ноябр",
    "декабр",
  ],
  ru: [
    "января",
    "февраля",
    "марта",
    "апреля",
    "мая",
    "июня",
    "июля",
    "августа",
    "сентября",
    "октября",
    "ноября",
    "декабря",
  ],
};

const MONTHS_SHORT: Record<string, readonly string[]> = {
  "uz-Latn": [
    "yan",
    "fev",
    "mar",
    "apr",
    "may",
    "iyn",
    "iyl",
    "avg",
    "sen",
    "okt",
    "noy",
    "dek",
  ],
  "uz-Cyrl": [
    "янв",
    "фев",
    "мар",
    "апр",
    "май",
    "июн",
    "июл",
    "авг",
    "сен",
    "окт",
    "ноя",
    "дек",
  ],
  ru: ["янв.", "фев.", "мар.", "апр.", "мая", "июн.", "июл.", "авг.", "сен.", "окт.", "ноя.", "дек."],
};

function tashkentParts(iso: string) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  const shifted = new Date(date.getTime() + TASHKENT_OFFSET_MS);
  return {
    day: shifted.getUTCDate(),
    month: shifted.getUTCMonth(),
    year: shifted.getUTCFullYear(),
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
  };
}

function localeKey(locale: string): string {
  return locale in MONTHS_LONG ? locale : "uz-Latn";
}

/** Format an ISO date for display in the active locale ("28 dekabr 2026"). */
export function formatDate(iso: string, locale: string, withYear = true): string {
  const parts = tashkentParts(iso);
  if (!parts) return "-";
  const key = localeKey(locale);
  const month = MONTHS_LONG[key][parts.month];
  const yearSuffix = key === "ru" ? " г." : "";
  return `${parts.day} ${month}${withYear ? ` ${parts.year}${yearSuffix}` : ""}`;
}

/** Format an ISO date + time for escrow timeline entries ("28 dek 14:05"). */
export function formatDateTime(iso: string, locale: string): string {
  const parts = tashkentParts(iso);
  if (!parts) return "-";
  const key = localeKey(locale);
  const month = MONTHS_SHORT[key][parts.month];
  const hh = String(parts.hours).padStart(2, "0");
  const mm = String(parts.minutes).padStart(2, "0");
  return `${parts.day} ${month} ${hh}:${mm}`;
}

/** Only allow same-origin relative redirect targets. */
export function safeNextPath(raw: string | null | undefined, fallback = "/tasks"): string {
  if (!raw) return fallback;
  if (!raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  return raw;
}
