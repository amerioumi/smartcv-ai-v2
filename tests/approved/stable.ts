/* Ce que partagent les références validées : un compte d'exemple figé et une capture stable. */
import { expect, request, type PlaywrightWorkerArgs, type Page, type ViewportSize } from '@playwright/test';
import pg from 'pg';
import { demoCv } from '../../src/features/demo/data';
import { codeIn, waitForMail } from '../support/outbox';
import { openStable } from '../visual/render';

const ORIGIN = 'http://localhost:3100';
const PASSWORD = 'Reference-mot-de-passe-1';

export type State = Awaited<ReturnType<Awaited<ReturnType<typeof request.newContext>>['storageState']>>;

/* Compte « Camille Durand » refait à neuf, avec son CV d'exemple. `more` ajoute les données propres à l'écran. */
export async function account(email: string, more?: (db: pg.Client, userId: string, cvId: string) => Promise<void>): Promise<State> {
  const db = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try {
    await db.query('delete from "user" where email = $1', [email]);
    const api = await request.newContext({ baseURL: ORIGIN, extraHTTPHeaders: { origin: ORIGIN } });
    await api.post('/api/auth/sign-up/email', { data: { name: 'Camille Durand', email, password: PASSWORD, acceptTerms: true } });
    const otp = codeIn(await waitForMail(email, /Confirmez/));
    expect((await api.post('/api/auth/email-otp/verify-email', { data: { email, otp } })).ok()).toBe(true);
    const { rows } = await db.query('select id from "user" where email = $1', [email]);
    const userId = rows[0].id;
    await db.query('begin');
    await db.query("select set_config('app.user_id', $1, true)", [userId]);
    const cv = await db.query('insert into cv (user_id, name, model, accent, content) values ($1, $2, $3, $4, $5) returning id', [userId, 'CV — Designer produit senior', 'colonne', '#1f5fd6', JSON.stringify(demoCv)]);
    await more?.(db, userId, cv.rows[0].id);
    await db.query('commit');
    const state = await api.storageState();
    await api.dispose();
    return state;
  } finally {
    await db.end();
  }
}

export type Launch = { playwright: PlaywrightWorkerArgs['playwright']; channel: string | undefined; launchOptions: object; baseURL: string | undefined; locale: string | undefined; timezoneId: string | undefined };

/* Ouvre l'écran, le met dans l'état voulu, puis compare. Avec `candidate`, écrit une image à relire au lieu de comparer. */
export async function snap(launch: Launch, state: State, route: string, theme: string, viewport: ViewportSize, prepare: (page: Page) => Promise<void>, file: string, candidate?: string) {
  const { playwright, channel, launchOptions, baseURL, locale, timezoneId } = launch;
  const { page, close } = await openStable(async () => {
    const browser = await playwright.chromium.launch({ ...launchOptions, channel });
    const context = await browser.newContext({ baseURL, locale, timezoneId, storageState: state, viewport });
    const page = await context.newPage();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`${route}?theme=${theme}`);
    await page.waitForFunction(async () => {
      await document.fonts.ready;
      return Object.keys(document.querySelector('button') ?? {}).some((k) => k.startsWith('__react')) && [...document.fonts].some((f) => f.family.includes('Figtree') && f.status === 'loaded');
    });
    await page.evaluate(async () => {
      const env = document.querySelector('.env');
      const url = env && getComputedStyle(env).backgroundImage.match(/url\("(.+)"\)/)?.[1];
      if (!url) return;
      const image = new Image();
      image.src = url;
      await image.decode();
    });
    await prepare(page);
    await page.mouse.move(0, 0);
    return { page, close: () => browser.close() };
  });
  /* Même précaution que pour les maquettes : tout faire repeindre avant la capture. */
  await page.evaluate(async () => {
    (document.activeElement as HTMLElement | null)?.blur();
    const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    document.body.style.display = 'none';
    await frames();
    document.body.style.display = '';
    await frames();
  });
  if (candidate) await page.screenshot({ path: `${candidate}/${file}`, fullPage: true, animations: 'disabled', caret: 'hide' });
  else await expect(page).toHaveScreenshot(file, { fullPage: true, timeout: 20_000 });
  await close();
}
