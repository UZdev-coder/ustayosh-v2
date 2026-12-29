"use client";

import { createTRPCReact } from "@trpc/react-query";
import type { AppRouter } from "@/server/router";

/** Typed tRPC React hooks shared by every client component. */
export const trpc = createTRPCReact<AppRouter>();
