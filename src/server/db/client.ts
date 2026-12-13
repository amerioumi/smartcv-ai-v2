import 'server-only';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { getEnv } from '@/server/env';
import * as schema from './schema';

/* Un seul pool par processus, y compris pendant le rechargement à chaud. */
const globalForDb = globalThis as unknown as { pool?: Pool };

export function getPool(): Pool {
  globalForDb.pool ??= new Pool({ connectionString: getEnv().DATABASE_URL, max: 10, connectionTimeoutMillis: 3000 });
  return globalForDb.pool;
}

export function getDb(): NodePgDatabase<typeof schema> {
  return drizzle(getPool(), { schema });
}
