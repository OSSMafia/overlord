import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema/index';

export type Database = ReturnType<typeof createDb>['db'];

/**
 * Create a Drizzle client over a postgres.js connection. Callers own the
 * lifecycle; use `closeDb` (or the returned `sql.end`) on shutdown.
 */
export function createDb(connectionString = process.env.DATABASE_URL) {
  if (!connectionString) {
    throw new Error('DATABASE_URL is not set');
  }
  const sql = postgres(connectionString, {
    max: Number(process.env.DB_POOL_MAX ?? 10),
    prepare: false,
  });
  const db = drizzle(sql, { schema, casing: 'snake_case' });
  return { db, sql };
}

/**
 * Process-wide singleton for the Next.js app (avoids exhausting connections
 * across hot reloads / serverless invocations).
 */
const globalForDb = globalThis as unknown as { __overlordDb?: ReturnType<typeof createDb> };

export function getDb(): Database {
  globalForDb.__overlordDb ??= createDb();
  return globalForDb.__overlordDb.db;
}

export { schema };
