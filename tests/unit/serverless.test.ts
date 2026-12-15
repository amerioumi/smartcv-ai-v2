/* Hébergement serverless (Vercel) : navigateur PDF, invitation, rappels quotidiens, accès des tâches planifiées, SMTP Gmail. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dueNotices, noticeText } from '@/features/applications/notices';
import type { AppDoc } from '@/features/applications/model';
import { envSchema, parseInviteCodes } from '@/server/env';

const base = { DATABASE_URL: 'postgresql://u:p@127.0.0.1:5433/db', AUTH_SECRET: 'x'.repeat(32) };

describe('configuration pour l’hébergement gratuit', () => {
  it('réduit le pool de connexions pour une fonction serverless et refuse les valeurs absurdes', () => {
    expect(envSchema.parse(base).DB_POOL_MAX).toBe(10);
    expect(envSchema.parse({ ...base, DB_POOL_MAX: '2' }).DB_POOL_MAX).toBe(2);
    expect(envSchema.safeParse({ ...base, DB_POOL_MAX: '0' }).success).toBe(false);
    expect(envSchema.safeParse({ ...base, DB_POOL_MAX: '500' }).success).toBe(false);
  });
  it('garde l’inscription libre par défaut et exige des codes solides en mode invitation', () => {
    expect(envSchema.parse(base).SIGNUP_MODE).toBe('open');
    expect(envSchema.safeParse({ ...base, SIGNUP_MODE: 'invite' }).success).toBe(false);
    expect(envSchema.safeParse({ ...base, SIGNUP_MODE: 'invite', INVITE_CODES: 'court' }).success).toBe(false);
    expect(envSchema.safeParse({ ...base, SIGNUP_MODE: 'invite', INVITE_CODES: 'un-code-assez-long, court' }).success).toBe(false);
    expect(envSchema.safeParse({ ...base, SIGNUP_MODE: 'invite', INVITE_CODES: 'un-code-assez-long' }).success).toBe(true);
    expect(parseInviteCodes(' abcdefghijkl , court ,, 123456789012')).toEqual(['abcdefghijkl', '123456789012']);
  });
  it('accepte l’adresse SMTP de Gmail avec mot de passe d’application (arobase et espaces encodés)', async () => {
    const { transport } = await import('@/server/email/send');
    const mailer = transport('smtps://projet.smartcv%40gmail.com:abcd%20efgh%20ijkl%20mnop@smtp.gmail.com:465') as unknown as { options: Record<string, unknown> };
    expect(mailer.options).toMatchObject({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user: 'projet.smartcv@gmail.com', pass: 'abcd efgh ijkl mnop' } });
  });
});

describe('navigateur des exports PDF', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); vi.doUnmock('@sparticuz/chromium-min'); });
  it('utilise le navigateur de la machine en local', async () => {
    const { launchOptions, isServerless } = await import('@/server/pdf-browser');
    expect(isServerless()).toBe(false);
    expect(await launchOptions('msedge')).toEqual({ channel: 'msedge' });
    expect(await launchOptions('')).toEqual({ channel: undefined });
  });
  it('utilise le Chromium allégé, téléchargé depuis l’archive officielle, sur Vercel', async () => {
    vi.stubEnv('VERCEL', '1');
    const executablePath = vi.fn(async (url?: string) => `/tmp/chromium?from=${url}`);
    vi.doMock('@sparticuz/chromium-min', () => ({ default: { executablePath, args: ['--no-sandbox'] } }));
    const { launchOptions, CHROMIUM_PACK } = await import('@/server/pdf-browser');
    expect(CHROMIUM_PACK).toMatch(/^https:\/\/github\.com\/Sparticuz\/chromium\/releases\/download\/v158\.0\.1\/chromium-v158\.0\.1-pack\.x64\.tar$/);
    expect(await launchOptions('msedge')).toEqual({ executablePath: `/tmp/chromium?from=${CHROMIUM_PACK}`, args: ['--no-sandbox'], headless: true });
    expect((await launchOptions('msedge', 'https://exemple.fr/pack.tar')).executablePath).toBe('/tmp/chromium?from=https://exemple.fr/pack.tar');
  });
});

describe('rappels : un seul passage par jour (plan gratuit)', () => {
  const app = (over: Partial<AppDoc>) => ({ id: 'a', company: 'Acme', role: 'Chef de projet', status: 'interview', archived: false, ...over }) as AppDoc;
  const prefs = { followUp: true, interview: true };
  const morning = new Date('2026-12-16T05:00:00Z'); // 06 h à Paris

  it('remplace « moins d’une heure avant » par « entretien aujourd’hui » et garde la veille et la relance', () => {
    const today = app({ interviewAt: '2026-12-16 14:30' });
    expect(dueNotices([today], prefs, morning).map((n) => n.kind)).toEqual([]);
    expect(dueNotices([today], prefs, morning, true).map((n) => n.kind)).toEqual(['interview_today']);
    expect(noticeText(dueNotices([today], prefs, morning, true)[0]!).subject).toBe('Entretien aujourd’hui : Acme');
    expect(dueNotices([app({ interviewAt: '2026-12-17 10:00' })], prefs, morning, true).map((n) => n.kind)).toEqual(['interview_eve']);
    expect(dueNotices([app({ status: 'sent', followUpOn: '2026-12-16' })], prefs, morning, true).map((n) => n.kind)).toEqual(['followup']);
  });
  it('ne signale pas un entretien déjà passé dans la journée', () => {
    const noon = new Date('2026-12-16T15:00:00Z'); // 16 h à Paris
    expect(dueNotices([app({ interviewAt: '2026-12-16 14:30' })], prefs, noon, true)).toEqual([]);
  });
});

describe('accès des tâches planifiées', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules(); });
  const secret = 's'.repeat(40);
  const call = async (header?: string) => {
    const { cronDenied } = await import('@/server/cron');
    return cronDenied(new Request('https://exemple.fr/api/cron/purge', { headers: header ? { authorization: header } : {} }));
  };
  it('n’existe pas sans secret', async () => {
    vi.stubEnv('DATABASE_URL', base.DATABASE_URL); vi.stubEnv('AUTH_SECRET', base.AUTH_SECRET);
    expect((await call())?.status).toBe(404);
  });
  it('refuse un jeton absent ou faux, accepte le bon (format envoyé par Vercel Cron)', async () => {
    vi.stubEnv('DATABASE_URL', base.DATABASE_URL); vi.stubEnv('AUTH_SECRET', base.AUTH_SECRET); vi.stubEnv('CRON_SECRET', secret);
    expect((await call())?.status).toBe(401);
    expect((await call('Bearer ' + 'x'.repeat(40)))?.status).toBe(401);
    expect((await call('Bearer court'))?.status).toBe(401);
    expect(await call(`Bearer ${secret}`)).toBeNull();
  });
});
