import 'server-only';
import { sql } from 'drizzle-orm';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { getEnv } from '@/server/env';
import { logWarn } from '@/server/log';
import * as schema from './schema';

/* Un seul pool par processus, y compris pendant le rechargement à chaud. */
const globalForDb = globalThis as unknown as { pool?: Pool };

export function getPool(): Pool {
  if (!globalForDb.pool) {
    /* 8 s : un hébergeur de base qui se réveille (Neon, veille après 5 minutes) répond en une à deux secondes. Les connexions
       inactives sont fermées vite : en serverless, une instance gelée ne doit pas garder une connexion que la base a coupée. */
    const pool = new Pool({ connectionString: getEnv().DATABASE_URL, max: getEnv().DB_POOL_MAX, connectionTimeoutMillis: 8000, idleTimeoutMillis: 10_000 });
    /* Une connexion coupée par la base ne doit pas arrêter le processus : le pool la remplace à la demande suivante. */
    pool.on('error', (error) => logWarn('Base de données', error));
    globalForDb.pool = pool;
  }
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
