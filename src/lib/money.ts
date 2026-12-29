// Money utilities. All amounts are integer tiyin (100 tiyin = 1 UZS).
// No floating point math is used for stored amounts or commission.

import {
  DEFAULT_COMMISSION_BPS,
  MAX_COMMISSION_BPS,
  MIN_COMMISSION_BPS,
  PRO_SUBSCRIPTION_PRICE_TIYIN,
} from "./types";

export { DEFAULT_COMMISSION_BPS, PRO_SUBSCRIPTION_PRICE_TIYIN };

const TIYIN_PER_SOM = 100;

/** Group an integer digit string with non-breaking spaces: "50000" -> "50 000". */
function groupDigits(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, "\u00A0");
}

/**
 * Convert integer tiyin to whole so'm (floor). Used for display only.
 */
export function tiyinToSom(tiyin: number): number {
  return Math.floor(tiyin / TIYIN_PER_SOM);
}

/**
 * Convert user-entered so'm to integer tiyin. Only used at the input boundary.
 */
export function somToTiyin(som: number): number {
  return Math.round(som * TIYIN_PER_SOM);
}

/**
 * Format integer tiyin as a human readable so'm string: "50 000 so'm".
 * Sub-so'm precision (rare) is shown with two decimals: "1 250,50 so'm".
 */
export function formatUzs(tiyin: number): string {
  if (!Number.isFinite(tiyin) || tiyin <= 0) return "0 so'm";
  const amount = Math.trunc(tiyin);
  const som = Math.floor(amount / TIYIN_PER_SOM);
  const remainder = amount % TIYIN_PER_SOM;
  const base = groupDigits(String(som));
  if (remainder === 0) return `${base} so'm`;
  const decimals = String(remainder).padStart(2, "0").replace(/0+$/, "") || "0";
  return `${base},${decimals} so'm`;
}

/**
 * Format integer tiyin as a compact plain number in so'm: "50 000".
 */
export function formatSom(tiyin: number): string {
  if (!Number.isFinite(tiyin) || tiyin <= 0) return "0";
  return groupDigits(String(Math.floor(tiyin / TIYIN_PER_SOM)));
}

/**
 * Format a rating stored as tenths (48 -> "4.8"). Returns "Yangi" when unrated.
 */
export function formatRating(ratingAvgX10: number): string {
  if (ratingAvgX10 <= 0) return "-";
  return (ratingAvgX10 / 10).toFixed(1).replace(".", ",");
}

/**
 * Format a rating score (e.g. 4.8) with one decimal.
 */
export function formatScore(score: number): string {
  return score.toFixed(1).replace(".", ",");
}

/**
 * Server-side commission calculation in integer tiyin.
 * commissionBps is basis points: 500 = 5%, 1000 = 10%.
 */
export function calculateCommission(amountTiyin: number, commissionBps: number): number {
  if (!Number.isInteger(amountTiyin) || amountTiyin < 0) {
    throw new Error("amountTiyin must be a non-negative integer");
  }
  if (
    !Number.isInteger(commissionBps) ||
    commissionBps < MIN_COMMISSION_BPS ||
    commissionBps > MAX_COMMISSION_BPS
  ) {
    throw new Error("Commission must be between 5% and 10% (500-1000 bps)");
  }
  return Math.round((amountTiyin * commissionBps) / 10_000);
}

/** Performer payout = amount - commission. */
export function calculatePerformerPayout(amountTiyin: number, commissionBps: number): number {
  return amountTiyin - calculateCommission(amountTiyin, commissionBps);
}

/**
 * Recalculate an aggregate rating in tenths from the sum of 1-5 star ratings.
 * 4.6 -> 46 (rounded to nearest tenth, integer math).
 */
export function ratingAvgTenthsFromSum(sumOfRatings: number, count: number): number {
  if (count <= 0) return 0;
  return Math.round((sumOfRatings * 10) / count);
}

/** Convert an average stored in tenths to a 0-100 integer percentage (for bars). */
export function ratingToPercent(ratingAvgX10: number): number {
  return Math.max(0, Math.min(100, Math.round(ratingAvgX10 * 2)));
}
