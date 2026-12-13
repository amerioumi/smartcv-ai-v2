import 'server-only';
import { sql } from 'drizzle-orm';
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

export type Tx = Parameters<Parameters<NodePgDatabase<typeof schema>['transaction']>[0]>[0];

/* Toute lecture ou écriture des données d'un compte passe par ici : la sécurité par ligne
   de PostgreSQL ne montre alors que les lignes de ce compte. */
export function withUser<T>(userId: string, work: (tx: Tx) => Promise<T>): Promise<T> {
  return getDb().transaction(async (tx) => {
    await tx.execute(sql`select set_config('app.user_id', ${userId}, true)`);
    return work(tx);
  });
}
