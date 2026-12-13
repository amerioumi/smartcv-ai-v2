import { defineConfig } from 'drizzle-kit';

try { process.loadEnvFile(); } catch { /* variables déjà fournies par l'environnement */ }

export default defineConfig({
  dialect: 'postgresql',
  schema: './src/server/db/schema.ts',
  out: './drizzle',
  /* Les migrations s'exécutent avec le propriétaire du schéma, jamais avec le rôle de l'application. */
  dbCredentials: { url: process.env.DATABASE_ADMIN_URL ?? '' },
});
