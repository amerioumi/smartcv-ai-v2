/* PostgreSQL local et portable (.local/pgsql) : aucun service Windows, aucun droit administrateur.
   Usage : node scripts/db.mjs init | start | stop | status | setup | migrate */
import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { appendFileSync, existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const root = fileURLToPath(new URL('..', import.meta.url));
const at = (p) => fileURLToPath(new URL(`../${p}`, import.meta.url));
/* PostgreSQL portable dans .local/pgsql, ou celui du poste : variable PG_BIN = dossier « bin » d'une installation de PostgreSQL 17 ou plus récent. */
const exe = (name) => `${name}${process.platform === 'win32' ? '.exe' : ''}`;
const bin = (name) => (process.env.PG_BIN ? `${process.env.PG_BIN.replace(/[\\/]+$/, '')}/${exe(name)}` : at(`.local/pgsql/bin/${exe(name)}`));
const data = at('.local/pgdata');
const envFile = at('.env');
const PORT = 5433;

function fail(message) {
  console.error(message);
  process.exit(1);
}

function run(program, args, stdio = 'inherit') {
  const result = spawnSync(program, args, { cwd: root, stdio });
  if (result.error) fail(`${program} : ${result.error.message}`);
  return result.status ?? 1;
}

/* Secrets générés sur la machine, écrits dans .env (ignoré par Git), jamais affichés. */
function addAuthSecret() {
  if (/^AUTH_SECRET=/m.test(readFileSync(envFile, 'utf8'))) return;
  appendFileSync(envFile, `AUTH_SECRET=${randomBytes(32).toString('base64url')}\n`);
  console.log('AUTH_SECRET ajouté à .env.');
}

function ensureEnv() {
  if (existsSync(envFile)) return addAuthSecret();
  const secret = () => randomBytes(24).toString('hex');
  const [superuser, owner, app] = [secret(), secret(), secret()];
  const url = (user, password, db) => `postgresql://${user}:${password}@127.0.0.1:${PORT}/${db}`;
  writeFileSync(envFile, [
    'APP_URL=http://localhost:3000',
    'AI_PROVIDER=mock',
    'NEXT_TELEMETRY_DISABLED=1',
    `DATABASE_URL=${url('smartcv_app', app, 'smartcv_dev')}`,
    `DATABASE_ADMIN_URL=${url('smartcv_owner', owner, 'smartcv_dev')}`,
    `TEST_DATABASE_URL=${url('smartcv_app', app, 'smartcv_test')}`,
    `TEST_DATABASE_ADMIN_URL=${url('smartcv_owner', owner, 'smartcv_test')}`,
    `POSTGRES_SUPERUSER_PASSWORD=${superuser}`,
    '',
  ].join('\n'), { mode: 0o600 });
  console.log('.env créé avec des mots de passe aléatoires.');
  addAuthSecret();
}

function env(name) {
  return process.env[name] || fail(`Variable manquante : ${name}`);
}

function init() {
  if (!existsSync(bin('initdb'))) fail('Binaires PostgreSQL introuvables : placez-les dans .local/pgsql ou définissez PG_BIN (voir README).');
  ensureEnv();
  process.loadEnvFile(envFile);
  if (existsSync(`${data}/PG_VERSION`)) return console.log('Base déjà initialisée.');
  const pwfile = at('.local/pwfile');
  writeFileSync(pwfile, env('POSTGRES_SUPERUSER_PASSWORD'), { mode: 0o600 });
  try {
    const status = run(bin('initdb'), ['-D', data, '-U', 'postgres', '-A', 'scram-sha-256', `--pwfile=${pwfile}`,
      '-E', 'UTF8', '--locale=C', '--locale-provider=builtin', '--builtin-locale=C.UTF-8']);
    if (status !== 0) process.exit(status);
  } finally {
    rmSync(pwfile, { force: true });
  }
}

const isRunning = () => run(bin('pg_ctl'), ['-D', data, 'status'], 'ignore') === 0;

function start() {
  if (isRunning()) return console.log(`PostgreSQL tourne déjà (port ${PORT}).`);
  /* Écoute sur la machine locale uniquement. */
  const status = run(bin('pg_ctl'), ['-D', data, '-l', at('.local/postgres.log'), '-w',
    '-o', `-p ${PORT} -c listen_addresses=127.0.0.1`, 'start'], 'ignore');
  if (status !== 0) fail('Démarrage impossible : voir .local/postgres.log.');
  console.log(`PostgreSQL démarré (port ${PORT}).`);
}

function stop() {
  if (!isRunning()) return console.log('PostgreSQL est arrêté.');
  process.exit(run(bin('pg_ctl'), ['-D', data, '-m', 'fast', '-w', 'stop']));
}

async function query(database, statements) {
  const client = new pg.Client({ host: '127.0.0.1', port: PORT, user: 'postgres', password: env('POSTGRES_SUPERUSER_PASSWORD'), database });
  await client.connect();
  try {
    for (const statement of statements) await statement(client);
  } finally {
    await client.end();
  }
}

/* Deux rôles : le propriétaire applique les migrations, l'application n'a que le droit de lire et d'écrire.
   Aucun des deux n'est super-utilisateur ni ne contourne la sécurité par ligne. */
async function setup() {
  process.loadEnvFile(envFile);
  const password = (name) => decodeURIComponent(new URL(env(name)).password);
  const roles = { smartcv_owner: password('DATABASE_ADMIN_URL'), smartcv_app: password('DATABASE_URL') };
  const databases = ['smartcv_dev', 'smartcv_test'];
  await query('postgres', [async (c) => {
    for (const [role, secret] of Object.entries(roles)) {
      const exists = await c.query('select 1 from pg_roles where rolname = $1', [role]);
      await c.query(`${exists.rowCount ? 'alter' : 'create'} role ${role} login nosuperuser nocreatedb nocreaterole nobypassrls password ${c.escapeLiteral(secret)}`);
    }
    for (const db of databases) {
      const exists = await c.query('select 1 from pg_database where datname = $1', [db]);
      if (!exists.rowCount) await c.query(`create database ${db} owner smartcv_owner`);
      await c.query(`revoke all on database ${db} from public`);
      await c.query(`grant connect on database ${db} to smartcv_app`);
    }
  }]);
  for (const db of databases) {
    await query(db, [
      (c) => c.query('alter schema public owner to smartcv_owner'),
      (c) => c.query('revoke create on schema public from public'),
      (c) => c.query('grant usage on schema public to smartcv_app'),
      (c) => c.query('alter default privileges for role smartcv_owner in schema public grant select, insert, update, delete on tables to smartcv_app'),
      (c) => c.query('alter default privileges for role smartcv_owner in schema public grant usage, select on sequences to smartcv_app'),
    ]);
  }
  console.log('Rôles et bases prêts : smartcv_dev, smartcv_test.');
}

/* Applique les migrations à la base de développement puis à la base de test, avec le propriétaire du schéma. */
function migrate() {
  process.loadEnvFile(envFile);
  for (const name of ['DATABASE_ADMIN_URL', 'TEST_DATABASE_ADMIN_URL']) {
    const result = spawnSync(process.execPath, [at('node_modules/drizzle-kit/bin.cjs'), 'migrate'], { cwd: root, stdio: 'inherit', env: { ...process.env, DATABASE_ADMIN_URL: env(name) } });
    if (result.status !== 0) process.exit(result.status ?? 1);
  }
}

const commands = {
  init, start, stop, setup, migrate,
  status: () => console.log(isRunning() ? `En marche (port ${PORT}).` : 'Arrêté.'),
};
const command = commands[process.argv[2]];
if (!command) fail('Usage : node scripts/db.mjs init | start | stop | status | setup | migrate');
await command();
