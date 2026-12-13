/* Chaque écran, sur ordinateur et mobile : aucune erreur dans la console, aucun débordement horizontal. */
import { expect, test } from '@playwright/test';
import { CAMILLE } from '../support/users';

const PUBLIC = [
  '/', '/connexion', '/inscription', '/mot-de-passe', '/tarifs', '/verification-email', '/double-authentification', '/mentions-legales',
  '/conditions-utilisation', '/confidentialite', '/cookies', '/acces-refuse', '/hors-ligne', '/maintenance', '/ecrans', '/dev/boite-mail',
];
const PRIVATE = [
  '/tableau-de-bord', '/createur', '/documents', '/analyse-ats', '/adaptation', '/lettres', '/candidatures', '/entretiens', '/modeles', '/profil',
];
const SIZES = [['ordinateur', 1440, 900], ['tablette', 820, 1180], ['mobile', 390, 844]] as const;

for (const [kind, routes, state] of [['publics', PUBLIC, undefined], ['privés', PRIVATE, CAMILLE.state]] as const) {
  test.describe(kind, () => {
    test.use({ storageState: state ?? { cookies: [], origins: [] } });
    for (const [device, width, height] of SIZES) {
      test(`les écrans ${kind} sont propres sur ${device}`, async ({ page }) => {
        test.setTimeout(120_000);
        const problems: string[] = [];
        let route = '';
        page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') problems.push(`${route} : ${m.text().slice(0, 200)}`); });
        page.on('pageerror', (e) => problems.push(`${route} : ${e.message.slice(0, 200)}`));
        await page.setViewportSize({ width, height });
        for (route of routes) {
          const response = await page.goto(route);
          expect(response?.status(), route).toBe(200);
          expect(new URL(page.url()).pathname, route).toBe(route);
          await expect(page.getByRole('heading').first(), route).toBeVisible();
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
          if (overflow > 0) problems.push(`${route} : déborde de ${overflow} px`);
        }
        expect(problems).toEqual([]);
      });
    }
  });
}

test('une adresse inconnue affiche la page 404 avec une sortie', async ({ page }) => {
  const response = await page.goto('/adresse-inexistante');
  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page introuvable' })).toBeVisible();
  await page.getByRole('main').getByRole('link', { name: 'Accueil', exact: true }).click();
  await expect(page).toHaveURL('/');
});
