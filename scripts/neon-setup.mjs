/* Prépare une base Neon (ou tout PostgreSQL géré) : crée le rôle applicatif sans droit de contourner la sécurité par ligne,
   lui donne le minimum, puis les migrations s'appliquent avec le propriétaire (scripts/migrate-prod.mjs).
   Usage : DATABASE_ADMIN_URL=<adresse directe du propriétaire> APP_ROLE_PASSWORD=<mot de passe à créer> node scripts/neon-setup.mjs
   Affiche l'adresse de l'application à mettre dans DATABASE_URL (le mot de passe n'est jamais journalisé). */
import { randomBytes } from 'node:crypto';
import pg from 'pg';

const url = process.env.DATABASE_ADMIN_URL;
if (!url) { console.error('DATABASE_ADMIN_URL manquante (adresse directe, non poolée, du rôle propriétaire).'); process.exit(1); }
const password = process.env.APP_ROLE_PASSWORD || randomBytes(24).toString('base64url');
const generated = !process.env.APP_ROLE_PASSWORD;
const admin = new URL(url);
const owner = decodeURIComponent(admin.username);

const client = new pg.Client({ connectionString: url });
await client.connect();
try {
  const exists = (await client.query("select 1 from pg_roles where rolname = 'smartcv_app'")).rowCount;
  /* Création avec le minimum de droits ; à la reprise, seul le mot de passe change (un propriétaire non super-utilisateur ne peut pas modifier les autres attributs). */
  await client.query(exists ? `alter role smartcv_app password ${client.escapeLiteral(password)}` : `create role smartcv_app login nosuperuser nocreatedb nocreaterole nobypassrls password ${client.escapeLiteral(password)}`);
  const db = admin.pathname.slice(1);
  await client.query(`grant connect on database "${db}" to smartcv_app`);
  await client.query('grant usage on schema public to smartcv_app');
  await client.query(`alter default privileges for role "${owner}" in schema public grant select, insert, update, delete on tables to smartcv_app`);
  await client.query(`alter default privileges for role "${owner}" in schema public grant usage, select on sequences to smartcv_app`);
  /* Les tables déjà créées par une migration précédente. */
  await client.query('grant select, insert, update, delete on all tables in schema public to smartcv_app');
  await client.query('grant usage, select on all sequences in schema public to smartcv_app');
  console.log(`Rôle smartcv_app prêt sur la base « ${db} » (propriétaire des migrations : ${owner}).`);
  if (generated) {
    const app = new URL(url);
    app.username = 'smartcv_app';
    app.password = password;
    console.log('DATABASE_URL à enregistrer dans Vercel (adresse poolée : remplacer l\'hôte par celui qui contient « -pooler ») :');
    console.log(app.href);
  } else console.log('Mot de passe : celui que vous avez fourni.');
} finally {
  await client.end();
}
