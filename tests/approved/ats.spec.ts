/* L'écran d'analyse ATS validé après la phase 4 s'écarte de sa maquette : il a ses propres références,
   versionnées dans __screens__/ et comparées avec les mêmes seuils que les maquettes.
   Les données sont figées (ats-analysis.json) pour que seule la présentation puisse faire varier l'image.
   Pour refaire les références après un changement de présentation validé : npm run visual:approve. */
import { readFileSync } from 'node:fs';
import { test } from '@playwright/test';
import { themes, viewports } from '../visual/screens';
import { account, snap, type State } from './stable';

const { offer, result } = JSON.parse(readFileSync(new URL('./ats-analysis.json', import.meta.url), 'utf8'));

let state: State;

test.beforeAll(async () => {
  state = await account('reference-ats@test.local', async (db, userId, cvId) => {
    for (const [label, cv, day, technical] of [['ancien-cv.pdf', null, '20', 71], ['CV — Designer produit senior', cvId, '28', result.technical]] as const)
      await db.query('insert into analysis (user_id, cv_id, label, offer, result, technical, content, match, created_at) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)',
        [userId, cv, label, offer, JSON.stringify(result), technical, result.content, result.match.score, `2026-11-${day}T10:00:00Z`]);
  });
});

for (const viewport of viewports) {
  for (const theme of themes) {
    test(`analyse-ats ${viewport.name} ${theme}`, async ({ playwright, channel, launchOptions, baseURL, locale, timezoneId }) => {
      await snap({ playwright, channel, launchOptions, baseURL, locale, timezoneId }, state, '/analyse-ats', theme, viewport, async (page) => {
        /* Les points à traiter suffisent à juger la liste : la page complète serait très longue. */
        await page.getByRole('button', { name: 'Prioritaires', exact: true }).click();
      }, `analyse-ats-${viewport.name}-${theme}.png`);
    });
  }
}
