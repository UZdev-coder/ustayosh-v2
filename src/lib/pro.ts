// Shared PRO subscription helpers used across serialization, ranking and services.

import type { User } from "./types";

/** True when the user's PRO subscription is active (not expired). */
export function isProActive(
  user: Pick<User, "isPro" | "proExpiresAt">,
  now: Date = new Date(),
): boolean {
  if (!user.isPro) return false;
  if (!user.proExpiresAt) return true;
  return user.proExpiresAt.getTime() > now.getTime();
}
