/* Inscription sur invitation (hébergement public) : sans code valable, aucun compte ni e-mail ; avec, tout fonctionne comme d'habitude. */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { codeIn, MAIL_DIR, mails, waitForMail } from '../support/outbox';

const ORIGIN = 'http://localhost:3000';
const CODE = 'invitation-prof-2026';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.APP_URL = ORIGIN;
process.env.EMAIL_TRANSPORT = 'outbox';
process.env.MAIL_DIR = MAIL_DIR;
process.env.AUTH_RATE_LIMIT = 'off';
process.env.SIGNUP_MODE = 'invite';
process.env.INVITE_CODES = `${CODE}, autre-code-secret-1`;

const run = Date.now().toString(36);
const address = (who: string) => `${who}-${run}@test.local`;
let route: (request: Request) => Promise<Response>;

const signUp = (email: string, extra: Record<string, unknown> = {}) =>
  route(new Request(`${ORIGIN}/api/auth/sign-up/email`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: ORIGIN, 'x-forwarded-for': '10.9.9.9' },
    body: JSON.stringify({ name: 'Invitée Test', email, password: 'Un-mot-de-passe-solide-1', acceptTerms: true, ...extra }),
  }));

beforeAll(async () => {
  vi.resetModules();
  route = (await import('@/app/api/auth/[...all]/route')).POST;
});

afterAll(async () => {
  const { getPool } = await import('@/server/db/client');
  await getPool().query('delete from "user" where email like $1', [`%-${run}@test.local`]);
  await getPool().end();
});

describe('inscription sur invitation', () => {
  it('refuse sans code, avec un mauvais code, avec un code trop court ou de mauvais type, sans créer de compte ni envoyer d’e-mail', async () => {
    for (const [who, extra] of [['sans', {}], ['faux', { inviteCode: 'invitation-prof-2027' }], ['court', { inviteCode: 'invitation' }], ['type', { inviteCode: 12345 }], ['vide', { inviteCode: '   ' }]] as const) {
      const response = await signUp(address(who), extra);
      expect(response.status, who).toBe(400);
      expect((await response.json()).code, who).toBe('INVITE_INVALID');
    }
    const { getPool } = await import('@/server/db/client');
    const found = await getPool().query('select count(*)::int as n from "user" where email like $1', [`%-${run}@test.local`]);
    expect(found.rows[0].n).toBe(0);
    for (const who of ['sans', 'faux', 'court', 'type', 'vide']) expect(mails(address(who)), who).toEqual([]);
  });

  it('accepte un code d’invitation valable (espaces tolérés) : le compte est créé et le code de confirmation part par e-mail', async () => {
    const email = address('invitee');
    expect((await signUp(email, { inviteCode: `  ${CODE} ` })).status).toBe(200);
    expect(codeIn(await waitForMail(email, /Confirmez votre adresse/))).toMatch(/^\d{6}$/);
  });

  it('accepte aussi le second code', async () => {
    expect((await signUp(address('second'), { inviteCode: 'autre-code-secret-1' })).status).toBe(200);
  });
});
