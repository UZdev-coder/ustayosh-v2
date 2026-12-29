/*
 * src/server/db/client.ts - lazy Drizzle client for PostgreSQL / Neon.
 *
 * The demo runtime uses the in-memory store (src/server/store.ts) when no
 * DATABASE_URL is configured, which keeps `next build` and local previews
 * working without a database. When DATABASE_URL is set, this client is
 * available to the Drizzle-backed repositories; schema lives in ./schema.ts.
 */

import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

export type Database = PostgresJsDatabase<typeof schema>;

let cached: Database | null = null;

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL);
}

export function getDb(): Database {
  if (cached) return cached;
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not configured");
  }
  const client = postgres(url, { max: 5, prepare: false });
  cached = drizzle(client, { schema });
  return cached;
}
