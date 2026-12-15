/* Écrans d'adaptation, de lettres et d'entretiens, devenus fonctionnels en phase 5 : leurs maquettes
   montraient des données inventées, ils auront leurs propres références.
   Références validées par l'utilisateur le 15 décembre 2026.
   Images à relire : REF_CANDIDATES=dossier npx playwright test --project=approved ai.spec
   Après un changement de présentation validé : npm run visual:approve -- ai.spec */
import { test, type Page } from '@playwright/test';
import { themes, viewports } from '../visual/screens';
import { account, snap, type State } from './stable';

const CANDIDATES = process.env.REF_CANDIDATES;
const OFFER = 'Product Designer senior\nNous recherchons une personne maîtrisant Figma, le prototypage, la recherche utilisateur et les design systems. La connaissance de Webflow et de l’accessibilité est attendue.';
const LETTER = 'Camille Durand\n\nMadame, Monsieur,\n\nVotre équipe recherche une personne capable de mener la conception d’un produit, de la recherche à la livraison. C’est le travail que j’aime faire.\n\nJe reste disponible pour un entretien.\n\nCamille Durand';

const SCREENS: [name: string, route: string, prepare: (page: Page) => Promise<void>][] = [
  ['adaptation', '/adaptation', async (page) => {
    await page.getByRole('textbox', { name: 'Texte de l’annonce', exact: true }).fill(OFFER);
    await page.getByRole('button', { name: 'Analyser l’offre', exact: true }).click();
    await page.locator('[data-terms] .chip').first().waitFor();
  }],
  ['lettres', '/lettres', async (page) => {
    await page.getByRole('textbox', { name: 'Entreprise', exact: true }).fill('Studio Lumen');
    await page.getByRole('textbox', { name: 'Poste', exact: true }).fill('Product Designer senior');
    await page.getByRole('textbox', { name: 'Texte de la lettre, modifiable' }).fill(LETTER);
  }],
  ['entretiens', '/entretiens', async () => {}],
];

let state: State;
test.beforeAll(async () => { state = await account('reference-ia@test.local'); });

for (const [name, route, prepare] of SCREENS) {
  for (const viewport of viewports) {
    for (const theme of themes) {
      test(`${name} ${viewport.name} ${theme}`, async ({ playwright, channel, launchOptions, baseURL, locale, timezoneId }) => {
        const file = `${name}-${viewport.name}-${theme}.png`;
        await snap({ playwright, channel, launchOptions, baseURL, locale, timezoneId }, state, route, theme, viewport, prepare, file, CANDIDATES);
      });
    }
  }
}
