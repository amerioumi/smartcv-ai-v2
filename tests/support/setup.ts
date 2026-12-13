import { mkdirSync, rmSync } from 'node:fs';
import { request } from '@playwright/test';
import pg from 'pg';
import { demoCv } from '../../src/features/demo/data';
import { EXAMPLE_CVS } from './cvs';
import { codeIn, MAIL_DIR, waitForMail } from './outbox';
import { CAMILLE } from './users';

export default async function setup() {
  if (process.env.VISUAL_SOURCE === 'mockups') return;
  rmSync(MAIL_DIR, { recursive: true, force: true });
  mkdirSync('.local/auth', { recursive: true });
  const db = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try {
    await db.query('delete from "user" where email like \'%@test.local\' or email = $1', [CAMILLE.email]);
    await db.query('delete from rate_limit');
    const origin = 'http://localhost:3100';
    const api = await request.newContext({ baseURL: origin, extraHTTPHeaders: { origin } });
    await api.post('/api/auth/sign-up/email', { data: { name: CAMILLE.name, email: CAMILLE.email, password: CAMILLE.password, acceptTerms: true } });
    const otp = codeIn(await waitForMail(CAMILLE.email, /Confirmez/));
    const verified = await api.post('/api/auth/email-otp/verify-email', { data: { email: CAMILLE.email, otp } });
    if (!verified.ok()) throw new Error(`Compte d’exemple non créé (${verified.status()})`);
    /* Le profil reprend les valeurs affichées par les maquettes. */
    const { rows } = await db.query('select id from "user" where email = $1', [CAMILLE.email]);
    await db.query('begin');
    await db.query("select set_config('app.user_id', $1, true)", [rows[0].id]);
    await db.query("update profile set phone = '06 00 00 00 00', job_title = 'Designer produit senior', city = 'Lyon' where user_id = $1", [rows[0].id]);
    for (const cv of EXAMPLE_CVS)
      await db.query('insert into cv (user_id, name, model, accent, content, updated_at) values ($1, $2, $3, $4, $5, $6)', [rows[0].id, cv.name, cv.model, cv.accent, JSON.stringify(demoCv), cv.updatedAt()]);
    await db.query('commit');
    await api.storageState({ path: CAMILLE.state });
    await api.dispose();
  } finally {
    await db.end();
  }
}
