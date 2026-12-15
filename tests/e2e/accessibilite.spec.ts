/* Accessibilité : axe-core (WCAG 2.2 niveau AA) sur chaque écran, en clair et en sombre, sur ordinateur et mobile.
   Les contrastes sur la photo de fond ne sont pas mesurables par axe : ils sont vérifiés sur les captures (phase de conception). */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { expect, test, type Page } from '@playwright/test';
import { CAMILLE } from '../support/users';

const axeSource = readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

const PUBLIC = ['/', '/connexion', '/inscription', '/mot-de-passe', '/tarifs', '/mentions-legales', '/conditions-utilisation', '/confidentialite', '/cookies', '/hors-ligne'];
const PRIVATE = ['/tableau-de-bord', '/createur', '/documents', '/analyse-ats', '/adaptation', '/lettres', '/candidatures', '/entretiens', '/modeles', '/profil'];
const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

type Finding = { page: string; theme: string; size: string; rule: string; impact: string; nodes: string[] };

async function scan(page: Page, route: string, theme: string, size: string): Promise<Finding[]> {
  await page.goto(`${route}${route.includes('?') ? '&' : '?'}theme=${theme}`);
  await page.waitForFunction(() => Object.keys(document.querySelector('button') ?? {}).some((k) => k.startsWith('__react')));
  await page.addScriptTag({ content: axeSource });
  const result = await page.evaluate(async (tags) => {
    const axe = (window as unknown as { axe: { run: (c: unknown, o: unknown) => Promise<{ violations: { id: string; impact: string; nodes: { target: string[] }[] }[] }> } }).axe;
    return axe.run(document, { runOnly: { type: 'tag', values: tags }, resultTypes: ['violations'] });
  }, TAGS);
  return result.violations.map((v) => ({ page: route, theme, size, rule: v.id, impact: v.impact, nodes: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) }));
}

for (const [kind, routes, state] of [['publics', PUBLIC, undefined], ['privés', PRIVATE, CAMILLE.state]] as const) {
  test.describe(`axe, écrans ${kind}`, () => {
    test.use({ storageState: state ?? { cookies: [], origins: [] } });
    for (const [size, width, height] of [['ordinateur', 1440, 900], ['mobile', 390, 844]] as const) {
      test(`aucune violation WCAG 2.2 AA sur ${size}`, async ({ page }) => {
        test.setTimeout(240_000);
        await page.setViewportSize({ width, height });
        const found: Finding[] = [];
        for (const route of routes) for (const theme of ['dark', 'light']) found.push(...await scan(page, route, theme, size));
        if (process.env.A11Y_REPORT) writeFileSync(`${process.env.A11Y_REPORT}-${kind}-${size}.json`, JSON.stringify(found, null, 1));
        expect(found.map((f) => `${f.page} [${f.theme}] ${f.rule} (${f.impact}) ${f.nodes[0]}`)).toEqual([]);
      });
    }
  });
}
