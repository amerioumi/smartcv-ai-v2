/* Données personnelles : l'export contient tout ce qui est lié au compte, et la suppression n'en laisse rien. */
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.APP_URL = 'http://localhost:3000';
process.env.EMAIL_TRANSPORT = 'outbox';

const run = Date.now().toString(36);
const id = `priv-${run}`;
const other = `priv-autre-${run}`;

let db: typeof import('@/server/db/client');
let data: typeof import('@/features/account/data');
let cvs: typeof import('@/features/cv/store');
let letters: typeof import('@/features/letters/store');
let apps: typeof import('@/features/applications/store');
let interviews: typeof import('@/features/interview/store');
let audit: typeof import('@/server/audit');

/* Les tables de la base qui portent une colonne user_id : la liste vient de la base, pas d'ici. */
const ownedTables = async () => (await db.getPool().query("select table_name from information_schema.columns where table_schema = 'public' and column_name = 'user_id' order by 1")).rows.map((r: { table_name: string }) => r.table_name);

beforeAll(async () => {
  db = await import('@/server/db/client');
  data = await import('@/features/account/data');
  cvs = await import('@/features/cv/store');
  letters = await import('@/features/letters/store');
  apps = await import('@/features/applications/store');
  interviews = await import('@/features/interview/store');
  audit = await import('@/server/audit');
  for (const u of [id, other]) await db.getPool().query('insert into "user" (id, name, email, email_verified) values ($1, $1, $2, true)', [u, `${u}@test.local`]);
  await db.withUser(id, async (tx) => {
    await tx.execute(sql`insert into profile (user_id) values (${id})`);
    await tx.execute(sql`insert into consent (user_id, kind, granted, version) values (${id}, 'terms', true, 'v1')`);
    await tx.execute(sql`insert into ai_usage (user_id, task, provider, model, status, input_hash) values (${id}, 'correct', 'mock', 'mock', 'ok', 'h')`);
    await tx.execute(sql`insert into analysis (user_id, label, result, technical, content) values (${id}, 'a', '{}'::jsonb, 1, 1)`);
    await tx.execute(sql`insert into reminder_subscriber (user_id) values (${id})`);
  });
  const cv = await cvs.createCv(id, {});
  await db.withUser(id, (tx) => tx.execute(sql`insert into cv_photo (cv_id, user_id, source, image, cx, cy, zoom) values (${cv.id}, ${id}, '\\x00'::bytea, '\\x00'::bytea, 0.5, 0.5, 1)`));
  await db.withUser(id, (tx) => tx.execute(sql`insert into cv_version (cv_id, user_id, model, accent, content) values (${cv.id}, ${id}, 'colonne', '#1f5fd6', '{}'::jsonb)`));
  await letters.saveLetter(id, { id: null, cvId: cv.id, company: 'A', role: 'B', tone: 'sobre', length: 'courte', body: 'Texte' });
  const { app } = await apps.createApplication(id, { company: 'Studio', role: 'Designer', status: 'sent', cvId: cv.id, letterId: null, offerUrl: '', offerText: '', contactName: '', contactEmail: '', contactPhone: '', notes: '', appliedOn: '', followUpOn: '', interviewAt: '' });
  await db.withUser(id, (tx) => tx.execute(sql`insert into reminder_sent (user_id, application_id, kind, due_key) values (${id}, ${app.id}, 'followup', 'k')`));
  await interviews.createInterview(id, { role: 'Designer', company: '', kind: 'rh', offer: '', questions: ['Présentez-vous.'] });
  await audit.audit(id, 'signed_in');
  await db.getPool().query("insert into session (id, expires_at, token, user_id) values ($1, now() + interval '1 day', $1, $2)", [`s-${run}`, id]);
  await db.getPool().query("insert into two_factor (id, secret, backup_codes, user_id) values ($1, 's', 'b', $2)", [`t-${run}`, id]);
  await db.getPool().query("insert into account (id, account_id, provider_id, user_id) values ($1, $2, 'credential', $2)", [`a-${run}`, id]);
});
afterAll(async () => {
  await db.getPool().query('delete from "user" where id in ($1, $2)', [id, other]);
  await db.getPool().end();
});

describe('export', () => {
  it('contient chaque catégorie de données du compte, sans secret', async () => {
    const out = await data.exportData(id) as Record<string, unknown>;
    for (const key of ['account', 'sessions', 'profile', 'consents', 'aiRequests', 'securityEvents', 'cvs', 'analyses', 'letters', 'applications', 'applicationHistory', 'reminders', 'interviews'])
      expect(out, key).toHaveProperty(key);
    for (const key of ['applications', 'applicationHistory', 'reminders', 'letters', 'interviews', 'analyses', 'aiRequests', 'securityEvents'])
      expect((out[key] as unknown[]).length, key).toBeGreaterThan(0);
    const text = JSON.stringify(out);
    for (const secret of ['password', 'token', 'secret', 'backup_codes', 'backupCodes']) expect(text.toLowerCase(), secret).not.toContain(`"${secret}"`);
  });
  it('chaque table liée à un compte est couverte : exportée ou expliquée', async () => {
    /* Tables techniques volontairement absentes de l'export : identifiants de connexion et secrets (jamais exportés), abonnement (déduit des préférences). */
    const covered: Record<string, string> = {
      account: 'secrets de connexion', two_factor: 'secret de double authentification', reminder_subscriber: 'déduit des préférences',
      ai_usage: 'aiRequests', analysis: 'analyses', application: 'applications', application_event: 'applicationHistory', audit_log: 'securityEvents', consent: 'consents',
      cv: 'cvs', cv_photo: 'cvs', cv_version: 'cvs', interview: 'interviews', letter: 'letters', profile: 'profile', reminder_sent: 'reminders', session: 'sessions',
    };
    expect((await ownedTables()).filter((t) => !(t in covered)), 'une nouvelle table doit être ajoutée à l’export, ou expliquée ici').toEqual([]);
  });
  it('ne contient rien d’un autre compte', async () => {
    expect(JSON.stringify(await data.exportData(other))).not.toContain('Studio');
  });
});

describe('suppression du compte', () => {
  it('n’en laisse aucune ligne, sauf le journal de sécurité, anonymisé', async () => {
    const tables = (await ownedTables()).filter((t) => t !== 'audit_log');
    const counts = () => db.withUser(id, async (tx) => {
      const out: Record<string, number> = {};
      for (const t of tables) out[t] = Number(((await tx.execute(sql.raw(`select count(*)::int as n from ${t} where user_id = '${id}'`))).rows[0] as { n: number }).n);
      return out;
    });
    /* Avant : chaque table contient des lignes du compte (sinon ce test ne prouve rien pour elle). */
    expect(Object.entries(await counts()).filter(([, n]) => n === 0).map(([t]) => t), 'tables non garnies par ce test').toEqual([]);

    await db.getPool().query('delete from "user" where id = $1', [id]);

    const after = await counts();
    expect(Object.entries(after).filter(([, n]) => n > 0)).toEqual([]);
    const { rows } = await db.getPool().query('select count(*)::int n from audit_log where user_id = $1', [id]);
    expect(rows[0].n).toBe(0);
  });
  it('le compte d’un autre n’est pas touché', async () => {
    const { rows } = await db.getPool().query('select count(*)::int n from "user" where id = $1', [other]);
    expect(rows[0].n).toBe(1);
  });
});
