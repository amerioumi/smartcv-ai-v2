/* Suivi des candidatures dans le navigateur : ajout, glisser-déposer, statuts, rappels, recherche, archivage,
   suppression, persistance, isolement entre comptes, tableau de bord et mobile. Aucun appel à l'IA. */
import { expect, test, type Browser, type BrowserContext, type Page } from '@playwright/test';
import pg from 'pg';
import { codeIn, waitForMail } from '../support/outbox';

test.describe.configure({ mode: 'serial' });

const run = Date.now().toString(36);
const ORIGIN = 'http://localhost:3100';
const CV = {
  name: 'Zoé Lefèvre', title: 'Designer produit', email: 'zoe@example.com', phone: '06 12 34 56 78', city: 'Lyon', summary: '',
  experiences: [{ role: 'Designer produit', company: 'Atelier Nord', period: '2021 – 2025', bullets: 'Refonte du parcours' }],
  education: [], skills: 'Figma',
};

let context: BrowserContext;
let other: BrowserContext;
let page: Page;
let mineEmail: string;

async function account(browser: Browser, who: string) {
  const fresh = await browser.newContext();
  const email = `${who}-${run}@test.local`;
  const headers = { origin: ORIGIN };
  await fresh.request.post(`${ORIGIN}/api/auth/sign-up/email`, { headers, data: { name: 'Zoé Lefèvre', email, password: 'Un-mot-de-passe-solide-1', acceptTerms: true } });
  const otp = codeIn(await waitForMail(email, /Confirmez/));
  expect((await fresh.request.post(`${ORIGIN}/api/auth/email-otp/verify-email`, { headers, data: { email, otp } })).ok()).toBe(true);
  return { fresh, email };
}

/* Un CV déposé directement en base. */
async function seedCv(email: string) {
  const db = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try {
    const user = (await db.query('select id from "user" where email = $1', [email])).rows[0].id as string;
    await db.query('begin');
    await db.query("select set_config('app.user_id', $1, true)", [user]);
    await db.query("insert into cv (user_id, name, model, accent, content) values ($1, 'CV — Zoé', 'colonne', '#1f5fd6', $2)", [user, JSON.stringify(CV)]);
    await db.query('commit');
  } finally { await db.end(); }
}

async function open(route: string, target: Page = page) {
  await target.goto(route);
  await target.waitForFunction(() => Object.keys(document.querySelector('button') ?? {}).some((k) => k.startsWith('__react')));
}
const lane = (name: string) => page.getByRole('region', { name, exact: true });
const dialog = () => page.getByRole('dialog');

async function add(company: string, role: string, extra: (d: ReturnType<typeof dialog>) => Promise<void> = async () => {}) {
  await page.getByRole('button', { name: 'Ajouter', exact: true }).first().click();
  await dialog().getByLabel('Entreprise').fill(company);
  await dialog().getByLabel('Poste', { exact: true }).fill(role);
  await extra(dialog());
  await dialog().getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(dialog()).toHaveCount(0);
}

test.beforeAll(async ({ browser }) => {
  const mine = await account(browser, 'cand');
  context = mine.fresh; mineEmail = mine.email;
  await seedCv(mineEmail);
  other = (await account(browser, 'cand-autre')).fresh;
  page = await context.newPage();
});
test.afterAll(async () => { await context.close(); await other.close(); });

test('un compte neuf voit un tableau vide, sans exemple inventé', async () => {
  await open('/candidatures');
  await expect(page.locator('[data-empty]')).toContainText('Aucune candidature pour l’instant');
  await expect(page.locator('.job')).toHaveCount(0);
  await expect(page.locator('[data-stats] .kpi b')).toHaveText(['0', '0', '0', '0']);
  for (const name of ['À préparer', 'Envoyée', 'Entretien', 'Offre reçue', 'Refusée']) await expect(lane(name)).toBeVisible();
});

test('ajouter une candidature : validation, CV lié, contact, notes, et persistance après rechargement', async () => {
  await page.getByRole('button', { name: 'Ajouter', exact: true }).first().click();
  await dialog().getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(dialog().getByRole('alert')).toContainText('obligatoires');
  await dialog().getByLabel('Entreprise').fill('Studio Lumen');
  await dialog().getByLabel('Poste', { exact: true }).fill('Product Designer');
  await dialog().getByLabel('Adresse de l’offre').fill('javascript:alert(1)');
  await dialog().getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(dialog().getByRole('alert')).toBeVisible();
  await dialog().getByLabel('Adresse de l’offre').fill('https://exemple.fr/offre');
  await dialog().getByLabel('CV utilisé').selectOption({ label: 'CV — Zoé' });
  await dialog().getByLabel('Contact (recruteur)').fill('Léa Martin');
  await dialog().getByLabel('E-mail du contact').fill('lea@exemple.fr');
  await dialog().getByLabel('Téléphone du contact').fill('01 02 03 04 05');
  await dialog().getByLabel('Notes personnelles').fill('Appeler mardi matin');
  await dialog().getByRole('button', { name: 'Ajouter', exact: true }).click();
  await expect(lane('À préparer').locator('.job')).toHaveCount(1);
  await expect(lane('À préparer')).toContainText('Studio Lumen');
  await expect(lane('À préparer')).toContainText('Léa Martin');

  await page.reload();
  await page.getByRole('button', { name: /Ouvrir Studio Lumen/ }).click();
  await expect(dialog().getByLabel('Contact (recruteur)')).toHaveValue('Léa Martin');
  await expect(dialog().getByLabel('E-mail du contact')).toHaveValue('lea@exemple.fr');
  await expect(dialog().getByLabel('Notes personnelles')).toHaveValue('Appeler mardi matin');
  await expect(dialog().getByLabel('Adresse de l’offre')).toHaveValue('https://exemple.fr/offre');
  await expect(dialog().getByLabel('CV utilisé')).toHaveValue(/.+/);
  await expect(dialog().getByRole('link', { name: 'Ouvrir le CV' })).toBeVisible();
  await expect(dialog().locator('[data-history]')).toContainText('Créée · À préparer');
  await dialog().getByRole('button', { name: 'Fermer' }).click();
});

test('glisser-déposer : le statut change, se garde, programme une relance et s’inscrit à l’historique', async () => {
  await lane('À préparer').locator('.job', { hasText: 'Studio Lumen' }).dragTo(lane('Envoyée'));
  await expect(lane('Envoyée').locator('.job')).toHaveCount(1);
  await expect(lane('À préparer').locator('.job')).toHaveCount(0);
  await expect(page.locator('[data-reminders]')).toContainText('Studio Lumen');
  await page.reload();
  await expect(lane('Envoyée').locator('.job', { hasText: 'Studio Lumen' })).toHaveCount(1);
  await expect(lane('Envoyée')).toContainText('Relance');
  await page.getByRole('button', { name: /Ouvrir Studio Lumen/ }).click();
  await expect(dialog().locator('[data-history]')).toContainText('À préparer → Envoyée');
  await expect(dialog().getByLabel('Envoyée le')).toHaveValue(/^\d{4}-\d{2}-\d{2}$/);
  await dialog().getByRole('button', { name: 'Fermer' }).click();
});

test('le menu de la carte déplace aussi, et le tableau de bord compte les vraies candidatures', async () => {
  await page.getByLabel('Étape de Studio Lumen').selectOption('interview');
  await expect(lane('Entretien').locator('.job')).toHaveCount(1);
  await page.getByRole('button', { name: /Ouvrir Studio Lumen/ }).click();
  await dialog().getByLabel('Entretien', { exact: true }).fill('2030-03-14T14:00');
  await dialog().getByRole('button', { name: 'Enregistrer' }).click();
  await expect(dialog()).toHaveCount(0);
  await expect(lane('Entretien')).toContainText('jeudi 14 mars, 14 h');
  await expect(page.locator('[data-stats] .kpi b')).toHaveText(['1', '1', '1', '0']);

  await open('/tableau-de-bord');
  await expect(page.locator('.kpi').filter({ hasText: 'candidature active' }).locator('b')).toHaveText('1');
  await expect(page.locator('.kpi').filter({ hasText: 'entretien à venir' }).locator('b')).toHaveText('1');
  await expect(page.locator('.a-next')).toContainText('Studio Lumen');
  await expect(page.locator('.a-next')).toContainText('jeudi 14 mars, 14 h');
  await expect(page.locator('.a-pipe')).not.toContainText('exemple');
  await expect(page.locator('.a-pipe .pipe b')).toHaveText(['0', '1', '1', '0']);
});

test('relance : le rappel s’affiche, « Relancée » le reprogramme', async () => {
  await open('/candidatures');
  await page.getByLabel('Étape de Studio Lumen').selectOption('sent');
  await expect(page.locator('[data-reminder=followup]')).toContainText('Studio Lumen');
  await page.locator('[data-reminder=followup]').getByRole('button', { name: 'Relancée' }).click();
  await expect(page.getByText(/Relance enregistrée/)).toBeVisible();
  await page.getByRole('button', { name: /Ouvrir Studio Lumen/ }).click();
  await expect(dialog().locator('[data-history]')).toContainText('Relance effectuée');
  await dialog().getByRole('button', { name: 'Fermer' }).click();
});

test('recherche, filtres et tri', async () => {
  await add('Banque Delta', 'Designer de services', async (d) => { await d.getByLabel('Notes personnelles').fill('Contact via un ancien collègue'); });
  await add('Étoile Média', 'UX Designer');
  await add('Atelier Sillage', 'Lead design', async (d) => { await d.getByLabel('Étape').selectOption('offer'); });
  await expect(page.locator('.job')).toHaveCount(4);

  const toolbar = page.getByRole('search');
  const search = page.getByRole('searchbox');
  await search.fill('etoile');
  await expect(page.locator('.job')).toHaveCount(1);
  await expect(page.locator('.job')).toContainText('Étoile Média');
  await search.fill('collègue');
  await expect(page.locator('.job')).toContainText('Banque Delta');
  await search.fill('zzz');
  await expect(page.locator('[data-none]')).toBeVisible();
  await page.getByRole('button', { name: 'Réinitialiser' }).click();
  await expect(page.locator('.job')).toHaveCount(4);

  await toolbar.getByRole('combobox').nth(0).selectOption('offer');
  await expect(page.locator('.job')).toHaveCount(1);
  await expect(lane('Offre reçue')).toContainText('Atelier Sillage');
  await page.getByRole('button', { name: 'Réinitialiser' }).click();

  await toolbar.getByRole('combobox').nth(1).selectOption({ label: 'CV — Zoé' });
  await expect(page.locator('.job')).toHaveCount(1);
  await page.getByRole('button', { name: 'Réinitialiser' }).click();

  await toolbar.getByRole('combobox').nth(2).selectOption('company');
  await expect(lane('À préparer').locator('.job b')).toHaveText(['Banque Delta', 'Étoile Média']);
  await page.getByRole('button', { name: 'Relances à faire' }).click();
  await expect(page.locator('.job')).toHaveCount(0);
  await page.getByRole('button', { name: 'Réinitialiser' }).click();
});

test('archiver, retrouver dans les archivées, restaurer, puis supprimer avec confirmation', async () => {
  await page.getByRole('button', { name: /Ouvrir Banque Delta/ }).click();
  await dialog().getByRole('button', { name: 'Archiver' }).click();
  await expect(page.locator('.job', { hasText: 'Banque Delta' })).toHaveCount(0);
  await expect(page.locator('[data-stats] .kpi b').first()).toHaveText('3');
  await page.getByRole('button', { name: 'Archivées' }).click();
  await expect(page.locator('.job')).toHaveCount(1);
  await page.getByRole('button', { name: /Ouvrir Banque Delta/ }).click();
  await expect(dialog().locator('[data-history]')).toContainText('Archivée');
  await dialog().getByRole('button', { name: 'Restaurer' }).click();
  await page.getByRole('button', { name: 'Archivées' }).click();
  await expect(lane('À préparer')).toContainText('Banque Delta');

  await page.reload();
  await page.getByRole('button', { name: /Ouvrir Banque Delta/ }).click();
  await dialog().getByRole('button', { name: 'Supprimer' }).click();
  await expect(dialog()).toContainText('seront effacés');
  await dialog().getByRole('button', { name: 'Annuler' }).click();
  await expect(page.locator('.job', { hasText: 'Banque Delta' })).toHaveCount(1);
  await dialog().getByRole('button', { name: 'Supprimer' }).click();
  await dialog().getByRole('button', { name: 'Supprimer' }).click();
  await expect(page.locator('.job', { hasText: 'Banque Delta' })).toHaveCount(0);
  await page.reload();
  await expect(page.locator('.job', { hasText: 'Banque Delta' })).toHaveCount(0);
});

test('un autre compte ne voit rien, et ne peut pas ouvrir une candidature par son adresse', async () => {
  const mineId = await (async () => {
    const db = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
    await db.connect();
    try {
      const user = (await db.query('select id from "user" where email = $1', [mineEmail])).rows[0].id as string;
      await db.query('begin');
      await db.query("select set_config('app.user_id', $1, true)", [user]);
      return (await db.query("select id from application where company = 'Studio Lumen'")).rows[0].id as string;
    } finally { await db.end(); }
  })();
  const theirs = await other.newPage();
  await open(`/candidatures?ouvrir=${mineId}`, theirs);
  await expect(theirs.locator('.job')).toHaveCount(0);
  await expect(theirs.getByRole('dialog')).toHaveCount(0);
  await expect(theirs.locator('[data-empty]')).toBeVisible();
  const mine = await page.context().request.get(`${ORIGIN}/api/compte/export`);
  expect(mine.ok()).toBe(true);
  const exported = await mine.json() as { applications: { company: string }[] };
  expect(exported.applications.map((a) => a.company)).toContain('Studio Lumen');
  const text = JSON.stringify(await (await other.request.get(`${ORIGIN}/api/compte/export`)).json());
  expect(text).not.toContain('Studio Lumen');
  await theirs.close();
});

test('sur mobile, rien ne déborde et une carte se déplace au menu', async () => {
  const phone = await context.newPage();
  await phone.setViewportSize({ width: 390, height: 844 });
  await open('/candidatures', phone);
  await expect(phone.locator('.job').first()).toBeVisible();
  const overflow = await phone.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(0);
  await phone.getByLabel('Étape de Studio Lumen').selectOption('rejected');
  await expect(phone.getByRole('region', { name: 'Refusée', exact: true }).locator('.job')).toHaveCount(1);
  await phone.getByRole('button', { name: /Ouvrir Studio Lumen/ }).click();
  const save = phone.getByRole('dialog').getByRole('button', { name: 'Enregistrer' });
  await save.scrollIntoViewIfNeeded();
  await expect(save).toBeInViewport();
  const box = await phone.getByRole('dialog').boundingBox();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  await phone.close();
});
