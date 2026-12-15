/* Suivi des candidatures, devenu fonctionnel en phase 6 : sa maquette montrait des entreprises inventées,
   il a donc ses propres références. Les dates sont fixes (2025 : toujours passées ; 2030 : toujours à venir),
   pour que les images ne changent pas avec le jour. La fiche (fenêtre) n'a pas de référence : le témoin de rendu
   est caché par une fenêtre modale ; elle est vérifiée par les tests de parcours.
   Références validées par l'utilisateur le 15 décembre 2026.
   Images à relire : REF_CANDIDATES=dossier npx playwright test --project=approved candidatures.spec
   Après un changement de présentation validé : npm run visual:approve -- candidatures.spec */
import { test, type Page } from '@playwright/test';
import { themes, viewports } from '../visual/screens';
import { account, snap, type State } from './stable';

const CANDIDATES = process.env.REF_CANDIDATES;

/* [entreprise, poste, étape, envoyée le, relance, entretien, contact] */
const ROWS: [string, string, string, string | null, string | null, string | null, string][] = [
  ['Atelier Sillage', 'Product Designer', 'todo', null, null, null, ''],
  ['Maison Cobalt', 'Lead design', 'todo', null, null, null, 'Inès Moreau'],
  ['Nova Santé', 'Designer produit senior', 'sent', '2025-01-02', '2025-01-09', null, ''],
  ['Orbe Mobilité', 'UX designer', 'sent', '2025-01-04', '2030-03-14', null, 'Paul Lambert'],
  ['Studio Lumen', 'Product Designer senior', 'interview', '2025-01-03', null, '2030-03-14 14:00', 'Léa Martin'],
  ['Horizon Culture', 'Designer produit senior', 'offer', '2025-01-01', null, null, ''],
  ['Banque Delta', 'Designer produit', 'rejected', '2025-01-02', null, null, ''],
];

async function seed(db: import('pg').Client, userId: string, cvId: string) {
  for (const [i, [company, role, status, applied, followUp, interview, contact]] of ROWS.entries()) {
    const stamp = `2025-02-${String(20 - i).padStart(2, '0')}T10:00:00Z`;
    const { rows } = await db.query(
      'insert into application (user_id, cv_id, company, role, status, applied_on, follow_up_on, interview_at, contact_name, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$10) returning id',
      [userId, cvId, company, role, status, applied, followUp, interview, contact, stamp],
    );
    await db.query('insert into application_event (user_id, application_id, kind, to_status, created_at) values ($1,$2,$3,$4,$5)', [userId, rows[0].id, 'created', status, stamp]);
  }
}

const SCREENS: [name: string, prepare: (page: Page) => Promise<void>][] = [
  ['candidatures-suivi', async (page) => { await page.locator('.job').first().waitFor(); }],
];

let state: State;
test.beforeAll(async () => { state = await account('reference-candidatures@test.local', seed); });

for (const [name, prepare] of SCREENS) {
  for (const viewport of viewports) {
    for (const theme of themes) {
      test(`${name} ${viewport.name} ${theme}`, async ({ playwright, channel, launchOptions, baseURL, locale, timezoneId }) => {
        const file = `${name}-${viewport.name}-${theme}.png`;
        await snap({ playwright, channel, launchOptions, baseURL, locale, timezoneId }, state, '/candidatures', theme, viewport, prepare, file, CANDIDATES);
      });
    }
  }
}
