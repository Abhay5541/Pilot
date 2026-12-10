import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

const globalForDb = globalThis as unknown as {
  __pgClient?: ReturnType<typeof postgres>;
  __drizzleDb?: PostgresJsDatabase<typeof schema>;
};

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

export function getDb(): PostgresJsDatabase<typeof schema> {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new Error(
      "DATABASE_URL is not configured. Copy .env.example to .env.local and add your Postgres connection string."
    );
  }

  if (!globalForDb.__pgClient) {
    // prepare: false is required for Supavisor Transaction Pooler (port 6543).
    globalForDb.__pgClient = postgres(url, {
      prepare: false,
      max: 10,
      idle_timeout: 20,
      connect_timeout: 10,
    });
  }

  if (!globalForDb.__drizzleDb) {
    globalForDb.__drizzleDb = drizzle(globalForDb.__pgClient, { schema });
  }

  return globalForDb.__drizzleDb;
}

export { schema };
