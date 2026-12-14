/* L'écran d'analyse ATS validé après la phase 4 s'écarte de sa maquette : il a ses propres références,
   versionnées dans __screens__/ et comparées avec les mêmes seuils que les maquettes.
   Les données sont figées (ats-analysis.json) pour que seule la présentation puisse faire varier l'image.
   Pour refaire les références après un changement de présentation validé : npm run visual:approve. */
import { readFileSync } from 'node:fs';
import { expect, request, test } from '@playwright/test';
import pg from 'pg';
import { demoCv } from '../../src/features/demo/data';
import { codeIn, waitForMail } from '../support/outbox';
import { openStable } from '../visual/render';
import { themes, viewports } from '../visual/screens';

const ORIGIN = 'http://localhost:3100';
const EMAIL = 'reference-ats@test.local';
const PASSWORD = 'Reference-mot-de-passe-1';
const { offer, result } = JSON.parse(readFileSync(new URL('./ats-analysis.json', import.meta.url), 'utf8'));

let state: Awaited<ReturnType<Awaited<ReturnType<typeof request.newContext>>['storageState']>>;

test.beforeAll(async () => {
  const db = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try {
    await db.query('delete from "user" where email = $1', [EMAIL]);
    const api = await request.newContext({ baseURL: ORIGIN, extraHTTPHeaders: { origin: ORIGIN } });
    await api.post('/api/auth/sign-up/email', { data: { name: 'Camille Durand', email: EMAIL, password: PASSWORD, acceptTerms: true } });
    const otp = codeIn(await waitForMail(EMAIL, /Confirmez/));
    expect((await api.post('/api/auth/email-otp/verify-email', { data: { email: EMAIL, otp } })).ok()).toBe(true);
    const { rows } = await db.query('select id from "user" where email = $1', [EMAIL]);
    const userId = rows[0].id;
    await db.query('begin');
    await db.query("select set_config('app.user_id', $1, true)", [userId]);
    const cv = await db.query('insert into cv (user_id, name, model, accent, content) values ($1, $2, $3, $4, $5) returning id', [userId, 'CV — Designer produit senior', 'colonne', '#1f5fd6', JSON.stringify(demoCv)]);
    for (const [label, cvId, day, technical] of [['ancien-cv.pdf', null, '20', 71], ['CV — Designer produit senior', cv.rows[0].id, '28', result.technical]] as const)
      await db.query('insert into analysis (user_id, cv_id, label, offer, result, technical, content, match, created_at) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
        [userId, cvId, label, offer, JSON.stringify(result), technical, result.content, result.match.score, `2026-11-${day}T10:00:00Z`]);
    await db.query('commit');
    state = await api.storageState();
    await api.dispose();
  } finally {
    await db.end();
  }
});

for (const viewport of viewports) {
  for (const theme of themes) {
    test(`analyse-ats ${viewport.name} ${theme}`, async ({ playwright, channel, launchOptions, baseURL, locale, timezoneId }) => {
      const { page, close } = await openStable(async () => {
        const browser = await playwright.chromium.launch({ ...launchOptions, channel });
        const context = await browser.newContext({ baseURL, locale, timezoneId, storageState: state, viewport: { width: viewport.width, height: viewport.height } });
        const page = await context.newPage();
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto(`/analyse-ats?theme=${theme}`);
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
        /* Les points à traiter suffisent à juger la liste : la page complète serait très longue. */
        await page.getByRole('button', { name: 'Prioritaires', exact: true }).click();
        await page.mouse.move(0, 0);
        return { page, close: () => browser.close() };
      });
      /* Même précaution que pour les maquettes : tout faire repeindre avant la capture. */
      await page.evaluate(async () => {
        const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
        document.body.style.display = 'none';
        await frames();
        document.body.style.display = '';
        await frames();
      });
      await expect(page).toHaveScreenshot(`analyse-ats-${viewport.name}-${theme}.png`, { fullPage: true, timeout: 20_000 });
      await close();
    });
  }
}
