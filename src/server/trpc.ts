import { initTRPC, TRPCError } from "@trpc/server";
import { cookies } from "next/headers";
import type { User } from "@/lib/types";
import { AppError, type AppErrorCode } from "./errors";
import {
  SESSION_COOKIE,
  SESSION_TTL_SECONDS,
  signSessionToken,
} from "./security";
import { resolveSessionUser } from "./services/auth";

export interface Context {
  user: User | null;
  setSession: (userId: string, sessionVersion: number) => void;
  clearSession: () => void;
}

/** Build the tRPC context for a request: resolves and validates the session cookie. */
export async function createTRPCContext(): Promise<Context> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  const user = resolveSessionUser(token);

  return {
    user,
    setSession: (userId, sessionVersion) => {
      cookieStore.set(SESSION_COOKIE, signSessionToken(userId, sessionVersion), {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: SESSION_TTL_SECONDS,
      });
    },
    clearSession: () => {
      cookieStore.delete(SESSION_COOKIE);
    },
  };
}

export function mapAppErrorToTRPC(error: AppError): TRPCError {
  const codeMap: Record<AppErrorCode, TRPCError["code"]> = {
    UNAUTHORIZED: "UNAUTHORIZED",
    FORBIDDEN: "FORBIDDEN",
    NOT_FOUND: "NOT_FOUND",
    CONFLICT: "CONFLICT",
    BAD_REQUEST: "BAD_REQUEST",
  };
  return new TRPCError({ code: codeMap[error.code], message: error.message, cause: error });
}

const t = initTRPC.context<Context>().create();

const errorMapping = t.middleware(async ({ next }) => {
  try {
    return await next();
  } catch (error) {
    if (error instanceof AppError) throw mapAppErrorToTRPC(error);
    throw error;
  }
});

export const router = t.router;
export const publicProcedure = t.procedure.use(errorMapping);

/** Requires a valid, non-revoked session. */
export const protectedProcedure = t.procedure.use(errorMapping).use(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Avval tizimga kiring" });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});

/** Requires an authenticated user with the ADMIN role. */
export const adminProcedure = t.procedure.use(errorMapping).use(({ ctx, next }) => {
  if (!ctx.user) {
    throw new TRPCError({ code: "UNAUTHORIZED", message: "Avval tizimga kiring" });
  }
  if (ctx.user.role !== "ADMIN") {
    throw new TRPCError({ code: "FORBIDDEN", message: "Faqat administrator uchun" });
  }
  return next({ ctx: { ...ctx, user: ctx.user } });
});
