import { Pool, type QueryResultRow } from "pg";
import { env } from "@/lib/env";

/**
 * One shared pool per process. Next.js dev hot-reloads modules, so the pool is
 * stashed on globalThis to avoid leaking connections on every recompile.
 */
const globalForDb = globalThis as unknown as { __coinsPool?: Pool };

export function getPool(): Pool {
  if (!env.databaseUrl) {
    throw new Error(
      "DATABASE_URL is not set. Copy .env.example to .env.local and point it at a PostgreSQL database, then run `npm run db:migrate && npm run db:seed`.",
    );
  }
  if (!globalForDb.__coinsPool) {
    globalForDb.__coinsPool = new Pool({ connectionString: env.databaseUrl, max: 10 });
  }
  return globalForDb.__coinsPool;
}

export async function query<T extends QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T[]> {
  const result = await getPool().query<T>(text, params);
  return result.rows;
}

export async function queryOne<T extends QueryResultRow>(
  text: string,
  params: unknown[] = [],
): Promise<T | null> {
  const rows = await query<T>(text, params);
  return rows[0] ?? null;
}
