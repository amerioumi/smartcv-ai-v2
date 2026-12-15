/* Test de restauration : restaure la dernière archive dans une base jetable, compare les effectifs de toutes les tables
   avec la base d'origine, vérifie les politiques de sécurité par ligne, puis supprime la base jetable.
   Usage : node scripts/restore-test.mjs [dossier]   (superutilisateur : RESTORE_ADMIN_URL ; base source : BACKUP_DATABASE_URL ou DATABASE_ADMIN_URL) */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import pg from 'pg';
try { process.loadEnvFile(); } catch { /* variables fournies par l'environnement */ }

const dir = process.argv[2] ?? 'backups/postgres';
const source = new URL(process.env.BACKUP_DATABASE_URL ?? process.env.DATABASE_ADMIN_URL ?? '');
const admin = new URL(process.env.RESTORE_ADMIN_URL ?? `postgres://postgres:${encodeURIComponent(process.env.POSTGRES_SUPERUSER_PASSWORD ?? '')}@${source.host}/postgres`);
const bin = (n) => (process.env.PG_BIN ? join(process.env.PG_BIN, n) : process.platform === 'win32' ? `.local/pgsql/bin/${n}.exe` : n);
const latest = readdirSync(dir).filter((n) => n.endsWith('.dump')).sort().at(-1);
if (!latest) { console.error('Aucune archive.'); process.exit(1); }
const file = join(dir, latest);
const expected = readFileSync(`${file}.sha256`, 'utf8').split(' ')[0];
if (createHash('sha256').update(readFileSync(file)).digest('hex') !== expected) { console.error('Empreinte invalide : archive altérée.'); process.exit(1); }

const temp = `smartcv_restore_${Date.now()}`;
const connect = async (u, db) => { const c = new pg.Client({ host: u.hostname, port: Number(u.port || 5432), user: decodeURIComponent(u.username), password: decodeURIComponent(u.password), database: db }); await c.connect(); return c; };
const counts = async (c) => {
  const tables = (await c.query("select tablename from pg_tables where schemaname='public' order by 1")).rows.map((r) => r.tablename);
  const out = {};
  for (const t of tables) out[t] = Number((await c.query(`select count(*) from "${t}"`)).rows[0].count);
  return out;
};
const adminClient = await connect(admin, 'postgres');
let ok = false;
try {
  await adminClient.query(`create database ${temp}`);
  const env = { ...process.env, PGPASSWORD: decodeURIComponent(admin.password) };
  const r = spawnSync(bin('pg_restore'), ['-h', admin.hostname, '-p', admin.port || '5432', '-U', decodeURIComponent(admin.username), '-d', temp, '--no-owner', '--exit-on-error', file], { env, encoding: 'utf8', stdio: ['ignore', 'ignore', 'pipe'] });
  if (r.status !== 0) throw new Error(`pg_restore : ${(r.stderr ?? '').split('\n')[0]}`);
  const restored = await connect(admin, temp);
  const rls = (await restored.query("select count(*) from pg_class where relrowsecurity and relnamespace='public'::regnamespace")).rows[0].count;
  const after = await counts(restored); await restored.end();
  const origin = await connect(source, source.pathname.slice(1));
  const rlsOrigin = (await origin.query("select count(*) from pg_class where relrowsecurity and relnamespace='public'::regnamespace")).rows[0].count;
  const before = await counts(origin); await origin.end();
  /* La source est lue avec le rôle de sauvegarde (qui contourne la sécurité par ligne) : les effectifs doivent être identiques. */
  const diffs = Object.keys(after).filter((t) => !(t in before) || after[t] !== before[t]);
  console.log(`Archive : ${latest}`);
  console.log(`Tables restaurées : ${Object.keys(after).length} · lignes : ${Object.values(after).reduce((a, b) => a + b, 0)} · tables avec sécurité par ligne : ${rls} (origine : ${rlsOrigin})`);
  if (rls !== rlsOrigin) throw new Error('Sécurité par ligne incomplète après restauration.');
  if (diffs.length) throw new Error(`Effectifs différents : ${diffs.join(', ')}`);
  console.log('Effectifs identiques table par table.');
  ok = true;
} catch (error) {
  console.error('Échec :', error instanceof Error ? error.message : error);
} finally {
  await adminClient.query(`drop database if exists ${temp}`);
  await adminClient.end();
}
console.log(ok ? 'Restauration vérifiée ; base jetable supprimée.' : 'Restauration NON vérifiée.');
process.exit(ok ? 0 : 1);
