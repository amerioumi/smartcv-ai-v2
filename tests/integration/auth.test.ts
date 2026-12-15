/* Sécurité de l'authentification et isolement des comptes, contre la base de test. */
import { sql } from 'drizzle-orm';
import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { codeIn, MAIL_DIR, mails, waitForMail } from '../support/outbox';
import { totp } from '../support/totp';

const ORIGIN = 'http://localhost:3000';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.APP_URL = ORIGIN;
process.env.EMAIL_TRANSPORT = 'outbox';
process.env.MAIL_DIR = MAIL_DIR;
process.env.AUTH_RATE_LIMIT = 'on';

const run = Date.now().toString(36);
const address = (who: string) => `${who}-${run}@test.local`;
const PASSWORD = 'Un-mot-de-passe-solide-1';

type Jar = Map<string, string>;
let route: (request: Request) => Promise<Response>;
let ip = 0;

/* Un « navigateur » minimal : garde ses cookies et son adresse IP. */
function client() {
  const jar: Jar = new Map();
  const address = `10.0.${Math.floor(++ip / 250)}.${ip % 250 + 1}`;
  return {
    jar,
    async post(path: string, body: Record<string, unknown> = {}, origin = ORIGIN) {
      const response = await route(new Request(`${ORIGIN}/api/auth${path}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin, 'x-forwarded-for': address, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') },
        body: JSON.stringify(body),
      }));
      for (const line of response.headers.getSetCookie()) {
        const [pair = ''] = line.split(';');
        const at = pair.indexOf('=');
        const [name, value] = [pair.slice(0, at), pair.slice(at + 1)];
        if (value) jar.set(name, value); else jar.delete(name);
      }
      const text = await response.text();
      let data: Record<string, unknown> = {};
      try { data = JSON.parse(text) ?? {}; } catch { /* réponse non JSON */ }
      return { status: response.status, data, cookies: response.headers.getSetCookie() };
    },
    session: async () => {
      const { getAuth } = await import('@/server/auth/auth');
      return getAuth().api.getSession({ headers: new Headers({ cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }) });
    },
    headers: () => new Headers({ origin: ORIGIN, cookie: [...jar].map(([k, v]) => `${k}=${v}`).join('; ') }),
  };
}

async function register(who: string) {
  const browser = client();
  const email = address(who);
  await browser.post('/sign-up/email', { name: `${who} Test`, email, password: PASSWORD, acceptTerms: true });
  const code = codeIn(await waitForMail(email, /Confirmez votre adresse/));
  const verified = await browser.post('/email-otp/verify-email', { email, otp: code });
  expect(verified.status).toBe(200);
  const session = await browser.session();
  return { browser, email, code, id: session!.user.id };
}

beforeAll(async () => {
  vi.resetModules();
  route = (await import('@/app/api/auth/[...all]/route')).POST;
});

afterAll(async () => {
  const { getPool } = await import('@/server/db/client');
  await getPool().query('delete from "user" where email like $1', [`%-${run}@test.local`]);
  await getPool().query('delete from rate_limit');
  await getPool().end();
});

describe('inscription et vérification', () => {
  it('exige l’acceptation des conditions et un mot de passe assez long', async () => {
    const browser = client();
    const email = address('regles');
    expect((await browser.post('/sign-up/email', { name: 'A B', email, password: PASSWORD })).data.code).toBe('TERMS_REQUIRED');
    expect((await browser.post('/sign-up/email', { name: 'A B', email, password: 'court', acceptTerms: true })).status).toBe(400);
    expect((await browser.post('/sign-up/email', { name: ' ', email, password: PASSWORD, acceptTerms: true })).status).toBe(400);
  });

  it('refuse la connexion tant que l’adresse n’est pas vérifiée, sans ouvrir de session', async () => {
    const browser = client();
    const email = address('attente');
    const signup = await browser.post('/sign-up/email', { name: 'En Attente', email, password: PASSWORD, acceptTerms: true });
    expect(signup.status).toBe(200);
    expect(await browser.session()).toBeNull();
    expect((await browser.post('/sign-in/email', { email, password: PASSWORD })).status).toBe(403);
    expect(await browser.session()).toBeNull();
  });

  it('conserve le mot de passe et les codes uniquement sous forme d’empreinte', async () => {
    const { getPool } = await import('@/server/db/client');
    const email = address('attente');
    /* La tentative de connexion envoie un second code : on attend qu'il soit écrit. */
    const code = codeIn(await waitForMail(email, /Confirmez/, 1));
    const { rows } = await getPool().query('select a.password from account a join "user" u on u.id = a.user_id where u.email = $1', [email]);
    expect(rows[0].password).not.toContain(PASSWORD);
    const codes = await getPool().query('select value from verification where identifier like $1', [`%${email}`]);
    expect(codes.rows.length).toBeGreaterThan(0);
    expect(codes.rows.every((r: { value: string }) => !r.value.includes(code))).toBe(true);
  });

  it('crée le profil et date l’accord aux conditions', async () => {
    const { id, email, browser } = await register('nouveau');
    const { getAccount, exportData } = await import('@/features/account/data');
    expect(await getAccount(id)).toMatchObject({ firstName: 'nouveau', lastName: 'Test', aiConsent: false });
    const data = await exportData(id);
    expect(data.account?.email).toBe(email);
    expect(data.consents.map((c) => c.kind).sort()).toEqual(['privacy', 'terms']);
    /* L'export ne contient aucun secret. */
    const session = await browser.session();
    const text = JSON.stringify(data);
    expect(text).not.toContain(session!.session.token);
    expect(text).not.toMatch(/"password"|backupCodes|"secret"|"token"/);
  });

  it('pose un cookie de session inaccessible aux scripts', async () => {
    const { email } = await register('cookie');
    const browser = client();
    const reply = await browser.post('/sign-in/email', { email, password: PASSWORD });
    const cookie = reply.cookies.find((c) => c.startsWith('smartcv.session_token='))!;
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);
  });
});

describe('ce qu’un attaquant ne doit pas pouvoir faire', () => {
  it('découvrir si une adresse a un compte', async () => {
    const { email } = await register('existant');
    const again = await client().post('/sign-up/email', { name: 'X Y', email, password: PASSWORD, acceptTerms: true });
    const fresh = await client().post('/sign-up/email', { name: 'X Y', email: address('inconnu'), password: PASSWORD, acceptTerms: true });
    expect(again.status).toBe(fresh.status);
    expect(Object.keys(again.data).sort()).toEqual(Object.keys(fresh.data).sort());
    await waitForMail(email, /déjà un compte/);

    const known = await client().post('/sign-in/email', { email, password: 'faux-mot-de-passe' });
    const unknown = await client().post('/sign-in/email', { email: address('personne'), password: 'faux-mot-de-passe' });
    expect([known.status, known.data.code]).toEqual([unknown.status, unknown.data.code]);

    const reset1 = await client().post('/email-otp/request-password-reset', { email });
    const reset2 = await client().post('/email-otp/request-password-reset', { email: address('personne') });
    expect([reset1.status, reset1.data]).toEqual([reset2.status, reset2.data]);
    await waitForMail(email, /Réinitialisez/);
    expect(mails(address('personne'))).toEqual([]);
  });

  it('atteindre les opérations non exposées', async () => {
    const { browser } = await register('curieux');
    for (const path of ['/sign-in/email-otp', '/get-session', '/list-sessions', '/delete-user', '/change-password', '/update-user', '/two-factor/enable', '/two-factor/disable', '/email-otp/request-email-change', '/sign-in/social'])
      expect((await browser.post(path, {})).status, path).toBe(404);
  });

  it('obtenir un code de connexion par e-mail, qui contournerait la double authentification', async () => {
    const { email } = await register('codeconnexion');
    expect((await client().post('/email-otp/send-verification-otp', { email, type: 'sign-in' })).status).toBe(400);
  });

  it('rouvrir une session avec un code de vérification sur un compte déjà vérifié', async () => {
    const { email } = await register('rejoue');
    await client().post('/email-otp/send-verification-otp', { email, type: 'email-verification' });
    const code = codeIn(await waitForMail(email, /Confirmez/, 1));
    const intruder = client();
    expect((await intruder.post('/email-otp/verify-email', { email, otp: code })).status).toBe(400);
    expect(await intruder.session()).toBeNull();
  });

  it('agir depuis un autre site avec les cookies de la victime', async () => {
    const { browser } = await register('csrf');
    const reply = await browser.post('/sign-out', {}, 'https://pirate.example');
    expect(reply.status).toBe(403);
    expect(await browser.session()).not.toBeNull();
  });

  it('forcer un mot de passe : la connexion est bloquée après cinq essais par minute', async () => {
    const browser = client();
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) statuses.push((await browser.post('/sign-in/email', { email: address('cible'), password: `essai-${i}-long` })).status);
    expect(statuses.slice(0, 5)).toEqual([401, 401, 401, 401, 401]);
    expect(statuses.slice(5)).toEqual([429, 429]);
  });

  it('contourner la limite en changeant d’adresse IP', async () => {
    const { email } = await register('tournant');
    const statuses: number[] = [];
    /* Chaque essai vient d'une adresse différente : seule la limite par compte peut arrêter l'attaque. */
    for (let i = 0; i < 12; i++) statuses.push((await client().post('/sign-in/email', { email, password: `essai-${i}-long` })).status);
    expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
    expect(statuses.slice(10)).toEqual([429, 429]);
    expect((await client().post('/sign-in/email', { email, password: PASSWORD })).status).toBe(429);
  });

  it('bloquer le titulaire : son appareil connu garde ses propres essais', async () => {
    const { browser: owner, email } = await register('titulaire');
    for (let i = 0; i < 12; i++) await client().post('/sign-in/email', { email, password: `essai-${i}-long` });
    /* L'inconnu reste bloqué, même avec le bon mot de passe et un faux cookie d'appareil connu. */
    const forger = client();
    for (const [name, value] of owner.jar) if (name.startsWith('smartcv.known.')) forger.jar.set(name, value.replace(/.{6}$/, 'aaaaaa'));
    expect(forger.jar.size).toBe(1);
    expect((await forger.post('/sign-in/email', { email, password: PASSWORD })).status).toBe(429);
    expect((await owner.post('/sign-in/email', { email, password: PASSWORD })).status).toBe(200);
  });

  it('lire le jeton de session depuis une réponse', async () => {
    const { email, browser } = await register('jeton');
    const login = client();
    const reply = await login.post('/sign-in/email', { email, password: PASSWORD });
    expect(reply.status).toBe(200);
    expect(JSON.stringify(reply.data)).not.toContain('token');
    /* Le cookie, lui, est bien posé : la session fonctionne. */
    expect(await login.session()).not.toBeNull();
    const token = (await browser.session())!.session.token;
    expect(token.length).toBeGreaterThan(20);
    expect(JSON.stringify(reply.data)).not.toContain((await login.session())!.session.token);
  });

  it('inonder une boîte e-mail de codes', async () => {
    const { email } = await register('inonde');
    const statuses: number[] = [];
    for (let i = 0; i < 7; i++) statuses.push((await client().post('/email-otp/request-password-reset', { email })).status);
    expect(statuses).toEqual([200, 200, 200, 200, 200, 429, 429]);
  });

  it('deviner un code : il est détruit après trois essais', async () => {
    const browser = client();
    const email = address('devine');
    await browser.post('/sign-up/email', { name: 'Devine Code', email, password: PASSWORD, acceptTerms: true });
    const code = codeIn(await waitForMail(email, /Confirmez/));
    const wrong = code === '000000' ? '111111' : '000000';
    for (let i = 0; i < 3; i++) await client().post('/email-otp/verify-email', { email, otp: wrong });
    expect((await client().post('/email-otp/verify-email', { email, otp: code })).status).not.toBe(200);
  });
});

describe('mot de passe et double authentification', () => {
  it('réinitialise le mot de passe et ferme les sessions ouvertes', async () => {
    const { browser, email } = await register('oubli');
    await client().post('/email-otp/request-password-reset', { email });
    const code = codeIn(await waitForMail(email, /Réinitialisez/));
    expect((await client().post('/email-otp/reset-password', { email, otp: code, password: 'Nouveau-mot-de-passe-2' })).status).toBe(200);
    expect(await browser.session()).toBeNull();
    expect((await client().post('/sign-in/email', { email, password: PASSWORD })).status).toBe(401);
    expect((await client().post('/sign-in/email', { email, password: 'Nouveau-mot-de-passe-2' })).status).toBe(200);
    /* Le code ne sert qu'une fois. */
    expect((await client().post('/email-otp/reset-password', { email, otp: code, password: 'Encore-un-autre-3' })).status).not.toBe(200);
  });

  it('exige le second facteur, et n’accepte un code de secours qu’une fois', async () => {
    const { browser, email } = await register('double');
    const { getAuth } = await import('@/server/auth/auth');
    const setup = await getAuth().api.enableTwoFactor({ body: { password: PASSWORD }, headers: browser.headers() });
    if (!('totpURI' in setup)) throw new Error('TOTP attendu');
    const secret = new URL(setup.totpURI).searchParams.get('secret')!;
    expect((await browser.post('/two-factor/verify-totp', { code: totp(secret) })).status).toBe(200);

    const login = client();
    const first = await login.post('/sign-in/email', { email, password: PASSWORD });
    expect(first.data.twoFactorRedirect).toBe(true);
    expect(await login.session()).toBeNull();
    expect((await login.post('/two-factor/verify-totp', { code: '000000' })).status).not.toBe(200);
    expect(await login.session()).toBeNull();
    const second2 = await login.post('/two-factor/verify-totp', { code: totp(secret) });
    expect(second2.status).toBe(200);
    expect(second2.data).not.toHaveProperty('token');
    expect(await login.session()).not.toBeNull();

    const backup = setup.backupCodes[0]!;
    const second = client();
    await second.post('/sign-in/email', { email, password: PASSWORD });
    expect((await second.post('/two-factor/verify-backup-code', { code: backup })).status).toBe(200);
    const third = client();
    await third.post('/sign-in/email', { email, password: PASSWORD });
    expect((await third.post('/two-factor/verify-backup-code', { code: backup })).status).not.toBe(200);
    expect(await third.session()).toBeNull();

    /* Le secret et les codes de secours ne sont pas lisibles dans la base. */
    const { getPool } = await import('@/server/db/client');
    const { rows } = await getPool().query('select t.secret, t.backup_codes from two_factor t join "user" u on u.id = t.user_id where u.email = $1', [email]);
    expect(rows[0].secret).not.toContain(secret);
    expect(rows[0].backup_codes).not.toContain(backup);
  });
});

describe('purge et protections des tables', () => {
  it('efface les sessions, codes et compteurs expirés, et eux seuls', async () => {
    const { id } = await register('purge');
    const { getPool } = await import('@/server/db/client');
    const { purgeExpired } = await import('@/server/purge');
    const pool = getPool();
    await pool.query("insert into session (id, user_id, token, expires_at, updated_at) values ($1, $2, $1, now() - interval '1 minute', now())", [`perime-${run}`, id]);
    await pool.query("insert into verification (id, identifier, value, expires_at) values ($1, $1, 'x', now() - interval '1 minute'), ($2, $2, 'x', now() + interval '5 minutes')", [`vieux-${run}`, `neuf-${run}`]);
    await pool.query('insert into rate_limit (id, key, count, last_request) values ($1, $1, 1, $2), ($3, $3, 1, $4)', [`ancien-${run}`, Date.now() - 2 * 86_400_000, `recent-${run}`, Date.now()]);
    const removed = await purgeExpired();
    expect(removed.sessions).toBeGreaterThanOrEqual(1);
    const left = async (sql: string, values: unknown[]) => (await pool.query(sql, values)).rows.map((r) => r.v as string);
    expect(await left('select id as v from session where user_id = $1 and id = $2', [id, `perime-${run}`])).toEqual([]);
    expect((await left('select id as v from session where user_id = $1', [id])).length).toBe(1);
    expect(await left('select id as v from verification where id in ($1, $2)', [`vieux-${run}`, `neuf-${run}`])).toEqual([`neuf-${run}`]);
    expect(await left('select id as v from rate_limit where id in ($1, $2)', [`ancien-${run}`, `recent-${run}`])).toEqual([`recent-${run}`]);
  });

  /* Toute nouvelle table doit soit être isolée par la base, soit figurer ici avec sa raison (docs/DECISIONS.md).
     reminder_subscriber ne contient qu'un identifiant de compte : le planificateur des rappels doit lister les abonnés de tous les comptes (le contenu des rappels, lui, est isolé). */
  it('chaque table est isolée par la base, sauf celles de l’authentification, le total des dépenses IA et la liste des abonnés aux rappels (sans donnée personnelle)', async () => {
    const { getPool } = await import('@/server/db/client');
    const { rows } = await getPool().query("select relname, relrowsecurity and relforcerowsecurity as isolated from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' order by relname");
    expect(rows.filter((r) => !r.isolated).map((r) => r.relname)).toEqual(['account', 'ai_budget', 'rate_limit', 'reminder_subscriber', 'session', 'two_factor', 'user', 'verification']);
  });

  it('le compte de l’application ne peut ni contourner l’isolement ni modifier le schéma', async () => {
    const { getPool } = await import('@/server/db/client');
    const { rows } = await getPool().query('select rolsuper, rolbypassrls, rolcreatedb, rolcreaterole from pg_roles where rolname = current_user');
    expect(rows[0]).toEqual({ rolsuper: false, rolbypassrls: false, rolcreatedb: false, rolcreaterole: false });
    await expect(getPool().query('create table intrus (id int)')).rejects.toThrow(/permission denied|droit refusé/i);
    await expect(getPool().query('alter table profile disable row level security')).rejects.toThrow(/owner|propriétaire/i);
  });
});

describe('isolement des comptes', () => {
  let alice: string;
  let bob: string;

  beforeAll(async () => {
    alice = (await register('alice')).id;
    bob = (await register('bob')).id;
  });

  it('la base ne montre rien sans compte désigné', async () => {
    const { getPool } = await import('@/server/db/client');
    for (const table of ['profile', 'consent', 'audit_log'])
      expect((await getPool().query(`select 1 from ${table}`)).rows, table).toEqual([]);
  });

  it('un compte ne lit ni ne modifie les données d’un autre, même avec une requête non filtrée', async () => {
    const { withUser } = await import('@/server/db/client');
    const { profile, consent } = await import('@/server/db/schema');
    expect(await withUser(alice, (tx) => tx.select({ id: profile.userId }).from(profile))).toEqual([{ id: alice }]);
    expect((await withUser(alice, (tx) => tx.select({ id: consent.userId }).from(consent))).every((r) => r.id === alice)).toBe(true);
    /* Mise à jour de toutes les lignes : seule la sienne est touchée. */
    const changed = await withUser(alice, (tx) => tx.update(profile).set({ city: 'Lyon' }).returning({ id: profile.userId }));
    expect(changed).toEqual([{ id: alice }]);
    await expect(withUser(alice, (tx) => tx.insert(consent).values({ userId: bob, kind: 'ai', granted: true, version: 'x' }))).rejects.toThrow();
  });

  it('les journaux et les accords ne peuvent pas être réécrits', async () => {
    const { withUser } = await import('@/server/db/client');
    for (const statement of ['delete from audit_log', "update audit_log set event = 'x'", 'delete from consent', 'update consent set granted = true'])
      await expect(withUser(alice, (tx) => tx.execute(sql.raw(statement))), statement).rejects.toMatchObject({ cause: { code: '42501' } });
  });

  it('la suppression efface le compte et anonymise son journal', async () => {
    const { browser, email, id } = await register('parti');
    const { getAuth } = await import('@/server/auth/auth');
    const { getPool } = await import('@/server/db/client');
    const admin = new pg.Client({ host: '127.0.0.1', port: 5433, database: 'smartcv_test', user: 'postgres', password: process.env.POSTGRES_SUPERUSER_PASSWORD });
    await admin.connect();
    try {
      const before = (await admin.query('select id from audit_log where user_id = $1', [id])).rows.map((r) => r.id);
      expect(before.length).toBeGreaterThan(0);
      await getAuth().api.deleteUser({ body: { password: PASSWORD }, headers: browser.headers() });
      for (const table of ['profile', 'consent', 'session', 'account'])
        expect((await admin.query(`select 1 from ${table} where user_id = $1`, [id])).rows, table).toEqual([]);
      expect((await getPool().query('select 1 from "user" where email = $1', [email])).rows).toEqual([]);
      const after = (await admin.query('select user_id from audit_log where id = any($1)', [before])).rows;
      expect(after).toHaveLength(before.length);
      expect(after.every((r) => r.user_id === null)).toBe(true);
    } finally {
      await admin.end();
    }
    expect((await client().post('/sign-in/email', { email, password: PASSWORD })).status).toBe(401);
  });
});
