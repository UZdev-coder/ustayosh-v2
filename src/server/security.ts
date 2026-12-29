// Password hashing + stateless session token signing (node runtime only).

import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

const SESSION_COOKIE = "ustayosh_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

export { SESSION_COOKIE, SESSION_TTL_SECONDS };

function authSecret(): string {
  return process.env.AUTH_SECRET ?? "ustayosh-dev-secret-change-in-production";
}

/** Hash a password with scrypt. Format: scrypt$<saltHex>$<hashHex>. */
export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 32).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hashHex] = parts;
  try {
    const expected = Buffer.from(hashHex, "hex");
    const actual = scryptSync(password, salt, expected.length);
    return expected.length === actual.length && timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export interface SessionTokenPayload {
  userId: string;
  sessionVersion: number;
  expiresAt: number; // unix seconds
}

function sign(data: string): string {
  return createHmac("sha256", authSecret()).update(data).digest("base64url");
}

/** Create a signed session token bound to the user's current sessionVersion. */
export function signSessionToken(
  userId: string,
  sessionVersion: number,
  now: Date = new Date(),
): string {
  const payload: SessionTokenPayload = {
    userId,
    sessionVersion,
    expiresAt: Math.floor(now.getTime() / 1000) + SESSION_TTL_SECONDS,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${body}.${sign(body)}`;
}

/** Verify signature + expiry. Stale sessionVersion is checked against the store separately. */
export function verifySessionToken(token: string, now: Date = new Date()): SessionTokenPayload | null {
  const [body, signature] = token.split(".");
  if (!body || !signature) return null;
  const expected = sign(body);
  const a = Buffer.from(signature);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8")) as SessionTokenPayload;
    if (
      typeof payload.userId !== "string" ||
      typeof payload.sessionVersion !== "number" ||
      typeof payload.expiresAt !== "number"
    ) {
      return null;
    }
    if (payload.expiresAt * 1000 <= now.getTime()) return null;
    return payload;
  } catch {
    return null;
  }
}
