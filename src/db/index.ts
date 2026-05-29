import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

/**
 * WARNING: This file is for server-side or CLI script usage only (e.g. migrations, seed scripts,
 * or Expo API routes).
 *
 * DO NOT import this file or any database connection instance directly in client-side
 * React Native screens or components. Mobile devices cannot safely store database secrets
 * or establish direct TCP connections to PostgreSQL, which will cause bundling and runtime errors.
 *
 * For client-side interactions, use the Supabase client defined in `src/lib/supabase.ts`.
 */

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl && typeof window === "undefined") {
  console.warn("DATABASE_URL is not defined. Ensure it is set in your environment variables.");
}

// Disable prefetch/prepare since Supabase transaction pooler does not support it
const client = postgres(databaseUrl || "", { prepare: false });
export const db = drizzle(client, { schema });
