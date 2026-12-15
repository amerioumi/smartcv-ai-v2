/* Sauvegarde PostgreSQL : archive pg_dump (format personnalisé, compressé) horodatée, rotation, empreinte SHA-256.
   Usage : node scripts/backup.mjs [dossier] [jours]   (BACKUP_DATABASE_URL, sinon DATABASE_ADMIN_URL ; pg_dump dans le PATH ou PG_BIN)
   Les archives contiennent des données personnelles : dossier hors Git, droits restreints, copie chiffrée hors du serveur. */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
try { process.loadEnvFile(); } catch { /* variables fournies par l'environnement */ }

const url = process.env.BACKUP_DATABASE_URL ?? process.env.DATABASE_ADMIN_URL;
if (!url) { console.error('BACKUP_DATABASE_URL ou DATABASE_ADMIN_URL manquante.'); process.exit(1); }
const dir = process.argv[2] ?? 'backups/postgres';
const keepDays = Number(process.argv[3] ?? 14);
const pgDump = process.env.PG_BIN ? join(process.env.PG_BIN, process.platform === 'win32' ? 'pg_dump.exe' : 'pg_dump') : process.platform === 'win32' && !process.env.PG_BIN ? '.local/pgsql/bin/pg_dump.exe' : 'pg_dump';

mkdirSync(dir, { recursive: true });
const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 19);
const file = join(dir, `smartcv-${stamp}.dump`);
/* Le mot de passe passe par l'environnement, jamais par la ligne de commande. */
const u = new URL(url);
const env = { ...process.env, PGPASSWORD: decodeURIComponent(u.password) };
const result = spawnSync(pgDump, ['-h', u.hostname, '-p', u.port || '5432', '-U', decodeURIComponent(u.username), '-d', u.pathname.slice(1), '-Fc', '-Z', '6', '--no-owner', '--no-privileges', '-f', file], { env, stdio: ['ignore', 'ignore', 'pipe'], encoding: 'utf8' });
if (result.status !== 0) { console.error('Échec de pg_dump :', (result.stderr ?? '').split('\n')[0]); process.exit(1); }
const sum = createHash('sha256').update(readFileSync(file)).digest('hex');
writeFileSync(`${file}.sha256`, `${sum}  ${file.split(/[\\/]/).pop()}\n`);
console.log(`Sauvegarde : ${file} (${(statSync(file).size / 1024).toFixed(0)} Ko, sha256 ${sum.slice(0, 12)}…)`);

/* Rotation : on supprime les archives plus anciennes que keepDays, jamais la plus récente. */
const old = Date.now() - keepDays * 86_400_000;
for (const name of readdirSync(dir)) {
  if (!/^smartcv-.*\.dump(\.sha256)?$/.test(name) || name.startsWith(`smartcv-${stamp}`)) continue;
  const path = join(dir, name);
  if (statSync(path).mtimeMs < old) { unlinkSync(path); console.log(`Supprimée (plus de ${keepDays} jours) : ${name}`); }
}
