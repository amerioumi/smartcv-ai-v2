import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { isPrivate } from '../../src/lib/routes';
import { CAMILLE } from '../support/users';
import { approvedChanges } from './approved-changes';
import { openStable } from './render';
import { screens, themes, viewports } from './screens';

const fromMockups = process.env.VISUAL_SOURCE === 'mockups';
const mockupUrl = (name: string) => new URL(`../../design-preview/d-horizon-liquid/${name}.html`, import.meta.url).href;
const photo = (name: string) => fileURLToPath(new URL(`../../design-preview/d-horizon-liquid/img/${name}.jpg`, import.meta.url));

for (const screen of screens) {
  /* Les pages privées sont capturées avec la session du compte d'exemple ; les autres, en visiteur. */
  test.describe(screen.name, () => {
  if (!fromMockups && isPrivate(screen.route)) test.use({ storageState: CAMILLE.state });
  for (const viewport of viewports) {
    for (const theme of themes) {
      /* Un navigateur neuf par capture : ce qu'il a dessiné avant ne doit rien changer à la suivante. */
      test(`${screen.name} ${viewport.name} ${theme}`, async ({ playwright, channel, launchOptions, baseURL, locale, timezoneId, storageState }) => {
        test.skip(!fromMockups && !screen.ready, 'own' in screen ? 'comparé à ses propres références validées (tests/approved), pas à la maquette' : 'écran pas encore construit');
        const open = async () => {
          const browser = await playwright.chromium.launch({ ...launchOptions, channel });
          const context = await browser.newContext({ baseURL, locale, timezoneId, storageState, viewport: { width: viewport.width, height: viewport.height } });
          const page = await context.newPage();
          await page.emulateMedia({ reducedMotion: 'reduce' });
          /* La comparaison porte sur la mise en page : l'application reçoit ici les photos d'origine,
             la recompression étant contrôlée à part (tests/visual/photos.spec.ts). */
          if (!fromMockups)
            await page.route('**/img/*.webp', (route) => route.fulfill({ path: photo(route.request().url().includes('jour') ? 'jour' : 'nuit'), contentType: 'image/jpeg' }));
          if (fromMockups) await approvedChanges(page, screen.mockup);
          await page.goto(`${fromMockups ? mockupUrl(screen.mockup) : screen.route}?theme=${theme}`);
          /* Les pages privées lisent la base : on attend leur contenu, pas l'écran « Chargement… ». */
          await expect(page.locator('.loading-screen')).toHaveCount(0);
          /* Sans la police, la capture serait fausse : on échoue plutôt que de comparer un autre texte. */
          await page.waitForFunction(async () => {
            await document.fonts.ready;
            return [...document.fonts].some((f) => f.family.includes('Figtree') && f.status === 'loaded');
          });
          /* La photo de fond doit être décodée. « networkidle » n’est pas fiable avec la navigation de Next.js. */
          await page.evaluate(async () => {
            const env = document.querySelector('.env');
            const url = env && getComputedStyle(env).backgroundImage.match(/url\("(.+)"\)/)?.[1];
            if (!url) return;
            const image = new Image();
            image.src = url;
            await image.decode();
          });
          return { page, close: () => browser.close() };
        };
        const { page, close } = await openStable(open);
        /* Ce qu'Edge a peint dépend de l'ordre dans lequel la page s'est construite (une page servie puis
           activée ne se construit pas comme une maquette) : on fait tout repeindre, des deux côtés. */
        await page.evaluate(async () => {
          const frames = () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
          document.body.style.display = 'none';
          await frames();
          document.body.style.display = '';
          await frames();
        });
        await expect(page).toHaveScreenshot(`${screen.name}-${viewport.name}-${theme}.png`, { fullPage: true, timeout: 20_000 });
        await close();
      });
    }
  }
  });
}
