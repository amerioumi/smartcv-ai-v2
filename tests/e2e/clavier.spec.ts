/* Accessibilité au clavier et reflux : lien d'évitement, fenêtres, focus jamais masqué (WCAG 2.4.11), reflux à 320 px (1.4.10). */
import { expect, test, type Page } from '@playwright/test';
import { CAMILLE } from '../support/users';

const PRIVATE = ['/tableau-de-bord', '/createur', '/documents', '/analyse-ats', '/adaptation', '/lettres', '/candidatures', '/entretiens', '/modeles', '/profil'];
const PUBLIC = ['/', '/connexion', '/inscription', '/tarifs'];

const ready = (page: Page) => page.waitForFunction(() => Object.keys(document.querySelector('button') ?? {}).some((k) => k.startsWith('__react')));

test('le lien d’évitement est le premier arrêt du clavier et mène au contenu', async ({ page }) => {
  await page.goto('/connexion');
  await ready(page);
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Aller au contenu' });
  await expect(skip).toBeFocused();
  await expect(skip).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page.locator('main#contenu')).toBeFocused();
});

test.describe('connecté', () => {
  test.use({ storageState: CAMILLE.state });

  test('une fenêtre s’ouvre au clavier, garde le focus, se ferme avec Échap et rend le focus', async ({ page }) => {
    await page.goto('/candidatures');
    await ready(page);
    const add = page.getByRole('button', { name: 'Ajouter', exact: true }).first();
    await add.focus();
    await page.keyboard.press('Enter');
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    /* Le focus reste dans la fenêtre, même après de nombreux appuis sur Tab. */
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press('Tab');
      /* Le focus est dans la fenêtre, ou sorti du document (barre du navigateur) : jamais sur la page derrière. */
      expect(await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement?.closest('dialog')))).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(add).toBeFocused();
  });

  for (const [device, width, height] of [['ordinateur', 1440, 900], ['mobile', 390, 844]] as const) {
    test(`au clavier, aucun élément ne reste masqué ou hors écran sur ${device}`, async ({ page }) => {
      test.setTimeout(240_000);
      await page.setViewportSize({ width, height });
      const hidden: string[] = [];
      for (const route of PRIVATE) {
        await page.goto(route);
        await ready(page);
        /* Sans défilement animé : la mesure se fait après l'arrivée du focus. */
        await page.addStyleTag({ content: 'html,body,*{scroll-behavior:auto!important}' });
        for (let i = 0; i < 45; i++) {
          await page.keyboard.press('Tab');
          const state = await page.evaluate(() => {
            const el = document.activeElement as HTMLElement | null;
            if (!el || el === document.body) return null;
            const r = el.getBoundingClientRect();
            if (!r.width || !r.height) return { name: el.tagName, problem: 'sans taille' };
            const x = Math.min(Math.max(r.left + r.width / 2, 1), window.innerWidth - 1), y = Math.min(Math.max(r.top + r.height / 2, 1), window.innerHeight - 1);
            const top = document.elementFromPoint(x, y);
            const visible = r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
            const covered = top && !(el === top || el.contains(top) || top.contains(el));
            const label = (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().slice(0, 30);
            return !visible ? { name: label, problem: 'hors écran' } : covered ? { name: label, problem: `masqué par ${top.tagName}.${String(top.className).slice(0, 25)}` } : null;
          });
          if (state) hidden.push(`${route} : « ${state.name} » ${state.problem}`);
        }
      }
      expect([...new Set(hidden)]).toEqual([]);
    });
  }

  test('à 320 px de large (zoom 400 %), aucun écran ne défile horizontalement', async ({ page }) => {
    test.setTimeout(120_000);
    await page.setViewportSize({ width: 320, height: 640 });
    const wide: string[] = [];
    for (const route of PRIVATE) {
      await page.goto(route);
      await ready(page);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      if (over > 0) wide.push(`${route} : ${over} px`);
    }
    expect(wide).toEqual([]);
  });
});

test('à 320 px de large, les écrans publics ne défilent pas horizontalement', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  const wide: string[] = [];
  for (const route of PUBLIC) {
    await page.goto(route);
    await ready(page);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    if (over > 0) wide.push(`${route} : ${over} px`);
  }
  expect(wide).toEqual([]);
});
