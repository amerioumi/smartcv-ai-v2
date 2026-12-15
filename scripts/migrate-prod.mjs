/* Migrations en production, sans drizzle-kit (outil de développement) : applique ./drizzle avec le propriétaire du schéma.
   Usage : DATABASE_ADMIN_URL=postgres://smartcv_owner:…@hôte/smartcv node scripts/migrate-prod.mjs */
import pg from 'pg';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';

const url = process.env.DATABASE_ADMIN_URL;
if (!url) { console.error('DATABASE_ADMIN_URL manquante.'); process.exit(1); }
const pool = new pg.Pool({ connectionString: url, max: 1 });
try {
  await migrate(drizzle(pool), { migrationsFolder: new URL('../drizzle', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
  console.log('Migrations appliquées.');
} catch (error) {
  console.error('Échec des migrations :', error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await pool.end();
}
