/* Créateur de CV et documents, dans le navigateur, avec un compte neuf. */
import { readFileSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import JSZip from 'jszip';
import { extractText, getDocumentProxy } from 'unpdf';
import { codeIn, waitForMail } from '../support/outbox';

test.describe.configure({ mode: 'serial' });

const run = Date.now().toString(36);
const ORIGIN = 'http://localhost:3100';

let context: BrowserContext;
let page: Page;
let other: BrowserContext;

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
const button = (name: string | RegExp, target: Page = page) => target.getByRole('button', { name, exact: typeof name === 'string' });
const status = (target: Page = page) => target.locator('.hello .muted');
const sheet = () => page.locator('[data-cv-live] .cv-fit > .cv');
/* Par le nom accessible : le texte d'une zone multiligne se mêle sinon à celui de son libellé. */
const field = (label: string) => page.getByRole('textbox', { name: label, exact: true });
const saved = () => expect(status()).toHaveText('Enregistré', { timeout: 15_000 });
const section = async (name: string) => {
  const details = page.locator('details.acc', { has: page.locator('summary', { hasText: name }) });
  if (!(await details.evaluate((el) => (el as HTMLDetailsElement).open))) await details.locator('summary').click();
};
const cvId = () => new URL(page.url()).searchParams.get('cv')!;

async function exportFile(format: 'PDF' | 'Word') {
  await button('Exporter').click();
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), page.getByRole('dialog').getByRole('button', { name: format }).click()]);
  return { name: download.suggestedFilename(), data: readFileSync(await download.path()) };
}

async function pdfText(data: Buffer) {
  const pdf = await getDocumentProxy(new Uint8Array(data));
  const { text } = await extractText(pdf, { mergePages: true });
  return { pages: pdf.numPages, text: text.replace(/\s+/g, ' ') };
}

test.beforeAll(async ({ browser }) => {
  context = await account(browser, 'createur');
  page = await context.newPage();
});
test.afterAll(async () => { await context.close(); await other?.close(); });

test('un compte neuf voit des listes vides et aucune donnée d’exemple dans ses documents', async () => {
  await open('/documents');
  await expect(page.getByText('Aucun document', { exact: true })).toBeVisible();
  await expect(page.locator('.doc')).toHaveCount(0);
  await open('/createur');
  await expect(page.getByText('Aucun CV pour l’instant')).toBeVisible();
  await open('/tableau-de-bord');
  await expect(page.getByText('Créez votre premier CV pour commencer.')).toBeVisible();
  await expect(page.getByText('Aucun document pour l’instant.')).toBeVisible();
});

test('le premier CV reprend les coordonnées du compte, sans rien inventer', async () => {
  await open('/createur');
  await button('Créer mon premier CV').click();
  await expect(page).toHaveURL(/\/createur\?cv=/);
  await expect(field('Nom complet')).toHaveValue('Zoé Lefèvre');
  await section('Profil');
  await expect(field('Résumé')).toHaveValue('');
  await expect(sheet()).toContainText('Zoé Lefèvre');
  await expect(sheet()).not.toContainText('Expériences');
});

test('la saisie s’affiche aussitôt, s’enregistre seule et survit au rechargement', async () => {
  await field('Poste visé').fill('Cheffe de projet « données »');
  await expect(sheet().locator('.role')).toHaveText('Cheffe de projet « données »');
  await field('Poste').fill('Analyste');
  await field('Entreprise').fill('Société Générale d’Études & Cie');
  await field('Réalisations (une par ligne)').fill('Réduit les délais de 30 %\nPiloté une équipe à Orléans');
  await saved();
  await page.reload();
  await expect(field('Poste')).toHaveValue('Analyste');
  await expect(sheet()).toContainText('Piloté une équipe à Orléans');
});

test('on ajoute et retire formations et expériences, sans texte inventé, dans les limites de l’enregistrement', async () => {
  await section('Formation');
  await button('Ajouter une formation').click();
  await field('Diplôme').fill('Master Données');
  await field('Établissement').fill('Université de Lyon');
  await expect(sheet()).toContainText('Université de Lyon');
  await button('Ajouter une expérience').click();
  await expect(field('Poste').last()).toHaveValue('');
  await expect(field('Entreprise').last()).toHaveValue('');
  await expect(field('Entreprise').last()).toHaveAttribute('maxlength', '160');
  await expect(field('Réalisations (une par ligne)').last()).toHaveAttribute('maxlength', '3000');
  await saved();
  await page.reload();
  await section('Formation');
  await expect(field('Diplôme')).toHaveValue('Master Données');
  await page.locator('details.acc', { hasText: 'Formation' }).getByRole('button', { name: 'Retirer' }).click();
  await expect(sheet()).not.toContainText('Université de Lyon');
  await page.locator('details.acc', { hasText: 'Expériences' }).getByRole('button', { name: 'Retirer' }).last().click();
  await saved();
});

test('le modèle et la couleur sont enregistrés', async () => {
  await button('Latéral').click();
  await button('Sapin').click();
  await saved();
  await page.reload();
  await expect(sheet()).toHaveClass(/t-lateral/);
  await expect(sheet()).toHaveAttribute('style', /#0f6b5c/);
});

test('le PDF contient le texte sélectionnable, accents et symboles compris', async () => {
  const file = await exportFile('PDF');
  expect(file.name).toBe('Mon CV.pdf');
  expect(file.data.subarray(0, 5).toString()).toBe('%PDF-');
  const { pages, text } = await pdfText(file.data);
  expect(pages).toBe(1);
  for (const expected of ['Zoé Lefèvre', 'Cheffe de projet « données »', 'Société Générale d’Études & Cie', 'Réduit les délais de 30 %'])
    expect(text).toContain(expected);
  /* Les titres de rubrique restent des mots entiers pour un logiciel qui lit le fichier. */
  expect(text).toMatch(/EXPÉRIENCES|Expériences/);
  /* Ordre de lecture du modèle latéral : identité et poste avant le corps du CV. */
  expect(text.indexOf('Cheffe de projet')).toBeLessThan(text.search(/EXPÉRIENCES|Expériences/));
});

test('le fichier Word reprend le contenu avec de vrais titres et des listes', async () => {
  const file = await exportFile('Word');
  expect(file.name).toBe('Mon CV.docx');
  const zip = await JSZip.loadAsync(file.data);
  const xml = await zip.file('word/document.xml')!.async('string');
  for (const expected of ['Zoé Lefèvre', 'Analyste', 'Société Générale d’Études &amp; Cie', 'Piloté une équipe à Orléans'])
    expect(xml).toContain(expected);
  expect(xml).toContain('Heading1');
  expect(xml).toContain('<w:numPr>');
});

test('un CV long passe sur plusieurs pages, à l’écran comme dans le PDF, sans rien perdre', async () => {
  test.slow();
  await button('Colonne').click();
  const bullets = (job: number) => Array.from({ length: 14 }, (_, i) => `Repère ${job}-${i} : amélioré un processus métier détaillé, mesuré puis documenté pour les équipes`).join('\n');
  await field('Réalisations (une par ligne)').fill(bullets(1));
  for (let job = 2; job <= 4; job++) {
    await button('Ajouter une expérience').click();
    await field('Poste').last().fill(`Poste numéro ${job}`);
    await field('Réalisations (une par ligne)').last().fill(bullets(job));
  }
  await section('Profil');
  await field('Résumé').fill('Anticonstitutionnellement'.repeat(20));
  await saved();
  const shown = await page.locator('[data-cv-live] .cv-page').count();
  expect(shown).toBeGreaterThanOrEqual(2);
  await expect(page.locator('.page-no').last()).toHaveText(`Page ${shown} sur ${shown}`);
  /* Aucun texte ne dépasse de sa feuille. */
  const overflow = await sheet().evaluateAll((sheets) => sheets.map((s) => {
    const box = s.getBoundingClientRect();
    return Math.max(0, ...[...s.querySelectorAll('li, p, header, .co')].map((el) => { const r = el.getBoundingClientRect(); return Math.max(r.bottom - box.bottom, r.right - box.right); }));
  }));
  expect(Math.max(...overflow)).toBeLessThan(1);

  const { pages, text } = await pdfText((await exportFile('PDF')).data);
  expect(pages).toBe(shown);
  for (let job = 1; job <= 4; job++) for (let i = 0; i < 14; i++) expect(text).toContain(`Repère ${job}-${i} :`);
});

test('renommer, dupliquer, rechercher et supprimer', async () => {
  await open('/documents');
  await button('Renommer').click();
  await page.getByRole('dialog').getByLabel('Nom du document').fill('CV — Données (été)');
  await page.getByRole('dialog').getByRole('button', { name: 'Renommer' }).click();
  await expect(page.locator('.doc b')).toHaveText('CV — Données (été)');
  await button('Dupliquer').click();
  await expect(page.locator('.doc')).toHaveCount(2);
  await expect(page.locator('.doc b').first()).toHaveText('CV — Données (été) (copie)');
  await page.getByLabel('Rechercher un document').fill('copie');
  await expect(page.locator('.doc')).toHaveCount(1);
  await page.getByLabel('Rechercher un document').fill('donnees');
  await expect(page.locator('.doc')).toHaveCount(2);
  await button('Supprimer').first().click();
  await expect(page.getByRole('dialog')).toContainText('définitivement');
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click();
  await expect(page.locator('.doc')).toHaveCount(1);
  await page.reload();
  await expect(page.locator('.doc b')).toHaveText('CV — Données (été)');
});

test('la bibliothèque applique un modèle au CV ouvert ou en crée un nouveau', async () => {
  await open('/modeles');
  await expect(page.locator('.tpl').first()).toContainText('Zoé Lefèvre');
  await page.locator('.tpl', { hasText: 'Filet' }).getByRole('link', { name: 'Utiliser' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Appliquer à ce CV' }).click();
  await expect(sheet().first()).toHaveClass(/v-filet/);
  await saved();
  await open('/modeles');
  await page.locator('.tpl', { hasText: 'Compact' }).getByRole('link', { name: 'Utiliser' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Créer un nouveau CV' }).click();
  /* L'ancien CV tient sur plusieurs pages : on attend le nouveau, qui n'en a qu'une. */
  await expect(sheet()).toHaveCount(1);
  await expect(sheet()).toHaveClass(/v-compact/);
  await open('/documents');
  await expect(page.locator('.doc')).toHaveCount(2);
});

test('hors ligne, la saisie est gardée sur l’appareil et proposée au retour', async () => {
  await open('/createur');
  await context.setOffline(true);
  await field('Ville').fill('Besançon');
  await expect(status()).toContainText('Hors ligne', { timeout: 15_000 });
  /* L'onglet est fermé avant que le réseau ne revienne. */
  const url = page.url();
  const next = await context.newPage();
  await page.close();
  page = next;
  await context.setOffline(false);
  await open(url.includes('cv=') ? url : '/createur');
  await expect(page.getByRole('dialog')).toContainText('Modifications non enregistrées');
  await button('Les reprendre').click();
  await expect(field('Ville')).toHaveValue('Besançon');
  await saved();
  await page.reload();
  await expect(field('Ville')).toHaveValue('Besançon');
});

test('deux onglets : le second ne peut pas écraser le premier sans le savoir', async () => {
  await open('/createur');
  const url = page.url();
  const second = await context.newPage();
  await open(url, second);
  await field('Téléphone').fill('01 11 11 11 11');
  await saved();
  await second.getByLabel('Téléphone', { exact: true }).fill('02 22 22 22 22');
  await expect(second.getByRole('dialog')).toContainText('modifié ailleurs', { timeout: 15_000 });
  await button('Afficher la version enregistrée', second).click();
  await expect(second.getByLabel('Téléphone', { exact: true })).toHaveValue('01 11 11 11 11');
  await second.close();
});

test('une version précédente peut être restaurée', async () => {
  await open('/createur');
  const before = await field('Poste visé').inputValue();
  await button('Versions').click();
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Restaurer' }).first()).toBeVisible();
  await page.getByRole('dialog').getByRole('button', { name: 'Restaurer' }).last().click();
  await expect(page.locator('.toast')).toHaveText('Version restaurée.');
  await saved();
  await button('Versions').click();
  /* L'état d'avant la restauration a été gardé. */
  await expect(page.getByRole('dialog')).toContainText(before || 'Sans poste visé');
});

test('un autre compte n’atteint ni la page, ni l’export, ni l’impression d’un CV', async ({ browser }) => {
  await open('/createur');
  const id = cvId() || (await page.evaluate(() => null));
  await open('/documents');
  const href = await page.locator('.doc a', { hasText: 'Ouvrir' }).first().getAttribute('href');
  const target = id || new URL(href!, ORIGIN).searchParams.get('cv')!;

  other = await account(browser, 'curieux-cv');
  for (const path of [`/api/cv/${target}/pdf`, `/api/cv/${target}/word`])
    expect((await other.request.get(`${ORIGIN}${path}`)).status(), path).toBe(404);
  /* La page d'impression est diffusée en continu : le code HTTP est déjà parti, c'est le contenu qui compte. */
  const printed = await (await other.request.get(`${ORIGIN}/impression/cv/${target}`)).text();
  for (const secret of ['Zoé Lefèvre — ', 'Société Générale', 'Besançon', 'Repère 1-0', 'print-page']) expect(printed, secret).not.toContain(secret);
  expect(printed).toContain('NEXT_HTTP_ERROR_FALLBACK;404');
  const spy = await other.newPage();
  await spy.goto(`${ORIGIN}/createur?cv=${target}`);
  await expect(spy).toHaveURL(`${ORIGIN}/documents`);
  await expect(spy.locator('.doc')).toHaveCount(0);

  const anonymous = await browser.newContext();
  for (const path of [`/api/cv/${target}/pdf`, `/api/cv/${target}/word`])
    expect((await anonymous.request.get(`${ORIGIN}${path}`)).status(), path).toBe(401);
  await anonymous.close();
});

test('l’export des données personnelles contient les CV', async () => {
  const data = await (await context.request.get(`${ORIGIN}/api/compte/export`)).json();
  expect(data.cvs.length).toBeGreaterThanOrEqual(2);
  expect(JSON.stringify(data.cvs)).toContain('Besançon');
});

test('se déconnecter efface les brouillons de cet appareil', async () => {
  await open('/profil');
  await page.evaluate(() => localStorage.setItem('smartcv-draft:test', '{}'));
  await button('Se déconnecter').click();
  await expect(page).toHaveURL('/connexion');
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => k.startsWith('smartcv-draft:')))).toEqual([]);
});
