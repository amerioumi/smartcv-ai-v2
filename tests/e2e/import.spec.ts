/* Import d'un CV et analyse ATS dans le navigateur, avec un compte neuf. */
import { readFileSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { OTHER_LAYOUT, pdfFrom } from '../support/cvfile';
import { codeIn, waitForMail } from '../support/outbox';

test.describe.configure({ mode: 'serial' });

const run = Date.now().toString(36);
const ORIGIN = 'http://localhost:3100';
const OFFER = 'Nous recherchons un comptable maîtrisant Excel, Sage 100, la fiscalité, la consolidation et SAP. SAP au quotidien, anglais apprécié.';

let context: BrowserContext;
let page: Page;
let other: BrowserContext;
let pdf: Buffer;
let cvUrl: string;

async function account(browser: import('@playwright/test').Browser, who: string) {
  const fresh = await browser.newContext({ extraHTTPHeaders: {}, acceptDownloads: true });
  const email = `${who}-${run}@test.local`;
  const headers = { origin: ORIGIN };
  await fresh.request.post(`${ORIGIN}/api/auth/sign-up/email`, { headers, data: { name: 'Zoé Lefèvre', email, password: 'Un-mot-de-passe-solide-1', acceptTerms: true } });
  const otp = codeIn(await waitForMail(email, /Confirmez/));
  expect((await fresh.request.post(`${ORIGIN}/api/auth/email-otp/verify-email`, { headers, data: { email, otp } })).ok()).toBe(true);
  return fresh;
}

async function open(route: string, target: Page = page) {
  await target.goto(route);
  await target.waitForFunction(() => Object.keys(document.querySelector('button') ?? {}).some((k) => k.startsWith('__react')));
}
const button = (name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });
const field = (label: string) => page.getByRole('textbox', { name: label, exact: true });
const choose = (name: string, buffer: Buffer) => page.getByLabel('Choisir un CV à importer').setInputFiles({ name, mimeType: 'application/octet-stream', buffer });
const review = () => page.getByRole('heading', { name: 'Vérifier le CV importé' });
const history = () => page.locator('.history li');
const ring = () => page.getByRole('region', { name: 'Scores' }).locator('.ring-label b');

async function exportFile(format: 'PDF' | 'Word') {
  await button('Exporter').click();
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), page.getByRole('dialog').getByRole('button', { name: format }).click()]);
  return readFileSync(await download.path());
}

test.beforeAll(async ({ browser }) => {
  context = await account(browser, 'import');
  page = await context.newPage();
  pdf = await pdfFrom(OTHER_LAYOUT);
});
test.afterAll(async () => { await context.close(); await other?.close(); });

test('un compte neuf n’affiche aucune note inventée', async () => {
  await open('/analyse-ats');
  await expect(page.getByText('Aucune analyse pour l’instant').first()).toBeVisible();
  await expect(history()).toHaveCount(0);
  await open('/tableau-de-bord');
  await expect(page.getByRole('link', { name: 'Analyser un CV' }).first()).toBeVisible();
});

test('les fichiers non acceptés sont refusés avec une explication', async () => {
  await open('/documents');
  await choose('notes.txt', Buffer.from('bonjour'));
  await expect(page.getByRole('alert').filter({ hasText: 'Format non accepté' })).toBeVisible();
  await choose('faux.pdf', Buffer.from('ceci n’est pas un PDF'));
  await expect(page.getByRole('alert').filter({ hasText: /PDF|Word/ })).toBeVisible();
  await expect(review()).toHaveCount(0);
  await choose('lourd.pdf', Buffer.alloc(5 * 1024 * 1024 + 1));
  await expect(page.getByRole('alert').filter({ hasText: 'trop lourd' })).toBeVisible();
});

test('abandonner un import n’enregistre rien', async () => {
  await choose('nadia.pdf', pdf);
  await expect(review()).toBeVisible();
  await button('Abandonner').click();
  await open('/documents');
  await expect(page.getByText('Aucun document', { exact: true })).toBeVisible();
});

test('importer un PDF, vérifier, corriger, créer', async () => {
  await choose('nadia.pdf', pdf);
  await expect(review()).toBeVisible();
  await expect(field('Nom complet')).toHaveValue('Nadia Benali');
  await expect(field('Adresse e-mail')).toHaveValue('nadia.benali@example.org');
  await expect(field('Poste').first()).toHaveValue('Comptable générale');
  await expect(page.getByRole('region', { name: 'Éléments non placés' })).toContainText('Arabe courant');
  await field('Poste visé').fill('Responsable comptable');
  await expect(page.locator('[data-cv-live] .cv-fit > .cv .role').first()).toHaveText('Responsable comptable');
  await field('Nom du document').fill('CV de Nadia');
  await button('Créer ce CV').click();
  await expect(page).toHaveURL(/\/createur\?cv=/);
  cvUrl = new URL(page.url()).pathname + new URL(page.url()).search;
  await open(cvUrl);
  await expect(field('Poste visé')).toHaveValue('Responsable comptable');
  await expect(field('Nom complet')).toHaveValue('Nadia Benali');
});

test('les fichiers exportés par l’application se réimportent, en PDF et en Word', async () => {
  const files = { pdf: await exportFile('PDF'), docx: await exportFile('Word') };
  for (const [extension, data] of Object.entries(files)) {
    await open('/documents');
    await choose(`export.${extension}`, data);
    await expect(review(), extension).toBeVisible();
    await expect(field('Nom complet'), extension).toHaveValue('Nadia Benali');
    await expect(field('Poste visé'), extension).toHaveValue('Responsable comptable');
    await expect(field('Entreprise').first(), extension).toHaveValue('Cabinet Ariège Conseil');
    await button('Abandonner').click();
  }
});

test('analyser un CV face à une offre, et écarter un terme', async () => {
  await open('/analyse-ats');
  await field('Offre d’emploi (facultative)').fill(OFFER);
  await button('Analyser').click();
  await expect(history()).toHaveCount(1, { timeout: 60_000 });
  await expect(ring()).toHaveText(/^\d+$/);
  const keywords = page.getByRole('region', { name: 'Mots-clés de l’offre' });
  const sap = keywords.getByRole('button', { name: 'SAP' });
  await expect(sap).toHaveAttribute('aria-pressed', 'true');
  const offerChip = history().first().getByText(/^Offre \d+$/);
  const before = Number((await offerChip.innerText()).split(' ')[1]);
  await sap.click();
  await expect(sap).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(async () => Number((await offerChip.innerText()).split(' ')[1])).toBeGreaterThan(before);
  await page.getByRole('region', { name: 'Points à corriger' }).getByRole('button', { name: 'Acquis' }).click();
  await button('Afficher le texte brut').click();
  await expect(page.getByRole('dialog')).toContainText('Nadia Benali');
});

test('analyser un fichier envoyé, retrouver l’historique, supprimer', async () => {
  await open('/analyse-ats');
  await expect(history()).toHaveCount(1);
  await page.getByLabel('Document à analyser').selectOption('file');
  await button('Analyser').click();
  await expect(page.getByRole('alert').filter({ hasText: 'Choisissez un fichier' })).toBeVisible();
  await page.getByLabel('Fichier à analyser').setInputFiles({ name: 'ancien.pdf', mimeType: 'application/pdf', buffer: pdf });
  await button('Analyser').click();
  await expect(history()).toHaveCount(2, { timeout: 60_000 });
  await page.reload();
  await expect(history()).toHaveCount(2);
  await expect(history().first()).toContainText('ancien.pdf');

  const score = await ring().innerText();
  await open('/tableau-de-bord');
  await expect(page.locator('.ring-label b').first()).toHaveText(score);

  await open('/analyse-ats');
  await button('Supprimer l’analyse de ancien.pdf').click();
  await expect(history()).toHaveCount(1);
  await page.reload();
  await expect(history()).toHaveCount(1);
});

test('les envois exigent une session, la bonne origine et un CV qui nous appartient', async ({ browser, playwright }) => {
  const anonymous = await playwright.request.newContext({ baseURL: ORIGIN });
  const file = { name: 'a.pdf', mimeType: 'application/pdf', buffer: pdf };
  for (const route of ['/api/import', '/api/analyses']) {
    expect((await anonymous.post(route, { headers: { origin: ORIGIN }, multipart: { file } })).status(), route).toBe(401);
    expect((await context.request.post(`${ORIGIN}${route}`, { headers: { origin: 'https://ailleurs.example' }, multipart: { file } })).status(), route).toBe(403);
  }
  await anonymous.dispose();

  other = await account(browser, 'import-autre');
  const mine = new URL(cvUrl, ORIGIN).searchParams.get('cv');
  const stolen = await other.request.post(`${ORIGIN}/api/analyses`, { headers: { origin: ORIGIN }, data: { cvId: mine, offer: '' } });
  expect(stolen.status()).toBe(404);
  const theirs = await other.newPage();
  await open('/analyse-ats', theirs);
  await expect(theirs.locator('.history li')).toHaveCount(0);
  await expect(theirs.getByText('Nadia')).toHaveCount(0);
});
