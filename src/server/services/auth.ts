import type { MeDTO } from "@/lib/dto";
import {
  loginInputSchema,
  registerInputSchema,
  type LoginInput,
  type RegisterInput,
  type User,
} from "@/lib/types";
import { AppError } from "../errors";
import { hashPassword, verifyPassword, verifySessionToken } from "../security";
import { getStore, type MemoryStore } from "../store";
import { toMeDTO } from "./serialize";

export function registerUser(input: RegisterInput, store: MemoryStore = getStore()): User {
  const data = registerInputSchema.parse(input);
  const email = data.email.trim().toLowerCase();
  if (store.findUserByEmail(email)) {
    throw new AppError("CONFLICT", "Bu email allaqachon ro'yxatdan o'tgan");
  }
  return store.createUser({
    name: data.name.trim(),
    email,
    emailVerified: false,
    image: null,
    passwordHash: hashPassword(data.password),
    role: "USER",
    region: data.region ?? null,
    bio: "",
    isPro: false,
    proExpiresAt: null,
    ratingAvgX10: 0,
    ratingCount: 0,
    sessionVersion: 0,
  });
}

export function loginUser(input: LoginInput, store: MemoryStore = getStore()): User {
  const data = loginInputSchema.parse(input);
  const user = store.findUserByEmail(data.email);
  if (!user || !verifyPassword(data.password, user.passwordHash)) {
    throw new AppError("UNAUTHORIZED", "Email yoki parol noto'g'ri");
  }
  return user;
}

/**
 * Validate a raw session token: signature, expiry, user existence, and that
 * the embedded sessionVersion still matches the user's current version.
 * Returns null when the session is stale (revoked by logout/password change).
 */
export function resolveSessionUser(
  token: string | undefined | null,
  store: MemoryStore = getStore(),
): User | null {
  if (!token) return null;
  const payload = verifySessionToken(token);
  if (!payload) return null;
  const user = store.findUserById(payload.userId);
  if (!user) return null;
  if (user.sessionVersion !== payload.sessionVersion) return null;
  return user;
}

/** Increment sessionVersion, invalidating every previously issued session. */
export function revokeSessions(userId: string, store: MemoryStore = getStore()): number {
  const version = store.incrementSessionVersion(userId);
  if (version === null) throw new AppError("NOT_FOUND", "Foydalanuvchi topilmadi");
  return version;
}

export function toMe(user: User): MeDTO {
  return toMeDTO(user);
}
