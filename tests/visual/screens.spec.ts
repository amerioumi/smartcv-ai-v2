import { expect, test } from '@playwright/test';
import { screens, themes, viewports } from './screens';

const fromMockups = process.env.VISUAL_SOURCE === 'mockups';
const mockupUrl = (name: string) => new URL(`../../design-preview/d-horizon-liquid/${name}.html`, import.meta.url).href;

for (const screen of screens) {
  for (const viewport of viewports) {
    for (const theme of themes) {
      test(`${screen.name} ${viewport.name} ${theme}`, async ({ page }) => {
        test.skip(!fromMockups && !screen.ready, 'écran pas encore construit');
        await page.setViewportSize({ width: viewport.width, height: viewport.height });
        await page.emulateMedia({ reducedMotion: 'reduce' });
        await page.goto(`${fromMockups ? mockupUrl(screen.mockup) : screen.route}?theme=${theme}`);
        /* Sans la police, la capture serait fausse : on échoue plutôt que de comparer un autre texte. */
        await page.waitForFunction(async () => {
          await document.fonts.ready;
          return [...document.fonts].some((f) => f.family.includes('Figtree') && f.status === 'loaded');
        });
        await page.waitForLoadState('networkidle');
        await expect(page).toHaveScreenshot(`${screen.name}-${viewport.name}-${theme}.png`, { fullPage: true, timeout: 20_000 });
      });
    }
  }
}
