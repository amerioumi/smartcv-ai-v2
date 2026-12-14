/* La photo du CV, dans le navigateur : cadrage, six modèles, exports, et accès réservés au propriétaire. */
import { readFileSync, writeFileSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import JSZip from 'jszip';
import sharp from 'sharp';
import { extractImages, extractText, getDocumentProxy } from 'unpdf';
import { MARK, portrait } from '../support/images';
import { codeIn, waitForMail } from '../support/outbox';

test.describe.configure({ mode: 'serial' });

const run = Date.now().toString(36);
const ORIGIN = 'http://localhost:3100';
const MODELS = ['Colonne', 'Classique', 'Latéral', 'Bandeau', 'Filet', 'Compact'];
/* Dossier facultatif où garder des captures à regarder. */
const SHOTS = process.env.PHOTO_SHOTS;

let context: BrowserContext;
let page: Page;
let id: string;
let portraitFile: Buffer;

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
const sheetPhoto = () => page.locator('[data-cv-live] .cv-fit > .cv .ph');
const saved = () => expect(page.locator('.hello .muted')).toHaveText('Enregistré', { timeout: 15_000 });
const choose = (name: string, data: Buffer, mimeType = 'image/jpeg') => page.getByLabel('Choisir une photo').setInputFiles({ name, mimeType, buffer: data });
const confirmCrop = async () => {
  await page.getByRole('dialog').getByRole('button', { name: 'Utiliser ce cadrage' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
};

async function exportFile(format: 'PDF' | 'Word') {
  await button('Exporter').click();
  const [download] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), page.getByRole('dialog').getByRole('button', { name: format }).click()]);
  return readFileSync(await download.path());
}

async function pdfContent(data: Buffer) {
  const pdf = await getDocumentProxy(new Uint8Array(data));
  const { text } = await extractText(pdf, { mergePages: true });
  let images = 0;
  for (let i = 1; i <= pdf.numPages; i++) images += (await extractImages(pdf, i)).length;
  return { images, text: text.replace(/\s+/g, ' ') };
}

/* La photo reste dans la feuille et ne recouvre aucun texte. */
const layout = () => page.locator('[data-cv-live] .cv-fit > .cv').first().evaluate((sheet) => {
  const photo = sheet.querySelector('.ph')!.getBoundingClientRect();
  const box = sheet.getBoundingClientRect();
  const range = document.createRange();
  const hits: string[] = [];
  const walker = document.createTreeWalker(sheet, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    range.selectNodeContents(node);
    for (const r of range.getClientRects())
      if (r.left < photo.right - 1 && r.right > photo.left + 1 && r.top < photo.bottom - 1 && r.bottom > photo.top + 1) hits.push(node.textContent!);
  }
  const style = getComputedStyle(sheet.querySelector('.ph')!);
  const centre = (photo.left + photo.width / 2 - box.left) / box.width;
  return {
    side: centre < 0.35 ? 'left' : centre > 0.65 ? 'right' : 'center', hits, inside: photo.left >= box.left - 1 && photo.right <= box.right + 1 && photo.top >= box.top - 1,
    ratio: Math.round((photo.width / photo.height) * 100) / 100, width: (sheet.querySelector('.ph') as HTMLElement).offsetWidth, round: style.borderTopLeftRadius === '50%',
  };
});

test.beforeAll(async ({ browser }) => {
  portraitFile = await portrait();
  context = await account(browser, 'photo');
  page = await context.newPage();
  await open('/createur');
  await button('Créer mon premier CV').click();
  await expect(page).toHaveURL(/\/createur\?cv=/);
  id = new URL(page.url()).searchParams.get('cv')!;
  await open(page.url());
});
test.afterAll(async () => { await context.close(); });

test('un CV n’a pas de photo tant qu’on n’en ajoute pas', async () => {
  await expect(button('Ajouter une photo')).toBeVisible();
  await expect(sheetPhoto()).toHaveCount(0);
  await expect(button('Supprimer')).toHaveCount(0);
});

test('les fichiers non acceptés sont refusés avec une explication', async () => {
  const error = page.locator('.photo-field .error');
  await choose('dessin.svg', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), 'image/svg+xml');
  await expect(error).toContainText('Format non accepté');
  await choose('lourde.jpg', Buffer.alloc(8 * 1024 * 1024 + 1));
  await expect(error).toContainText('8 Mo');
  await choose('petite.jpg', await portrait(120, 120));
  await expect(page.getByRole('dialog')).toContainText('trop petite');
  await button('Annuler').click();
  await choose('faux.jpg', Buffer.from('ceci n’est pas une image'));
  await expect(page.getByRole('dialog')).toContainText('illisible');
  await button('Annuler').click();
  await expect(sheetPhoto()).toHaveCount(0);
});

test('importer, cadrer, et retrouver la photo à la réouverture', async () => {
  await choose('portrait.jpg', portraitFile);
  const box = page.locator('.crop-box img');
  await expect(box).toBeVisible();
  const before = await box.getAttribute('style');
  await page.getByLabel('Agrandissement').fill('1.5');
  const frame = page.locator('.crop-box');
  await frame.press('ArrowLeft');
  const bounds = (await frame.boundingBox())!;
  await page.mouse.move(bounds.x + 160, bounds.y + 160);
  await page.mouse.down();
  await page.mouse.move(bounds.x + 190, bounds.y + 140, { steps: 4 });
  await page.mouse.up();
  expect(await box.getAttribute('style')).not.toBe(before);
  if (SHOTS) await page.screenshot({ path: `${SHOTS}/cadrage.png` });
  await confirmCrop();
  await expect(sheetPhoto()).toHaveCount(1);
  await expect.poll(() => sheetPhoto().evaluate((img: HTMLImageElement) => img.naturalWidth)).toBe(600);
  await page.reload();
  await expect(sheetPhoto()).toHaveCount(1);
  /* La saisie du texte continue de s'enregistrer : la photo ne crée pas de conflit. */
  await page.getByRole('textbox', { name: 'Poste visé', exact: true }).fill('Cheffe de projet données et transformation numérique');
  await page.getByRole('textbox', { name: 'Ville', exact: true }).fill('Besançon');
  await saved();
});

test('chaque modèle place la photo à sa façon, sans recouvrir le texte', async () => {
  test.slow();
  /* « Latéral » : centrée dans la colonne de gauche de la feuille. */
  const shapes: Record<string, { side: string; ratio: number; round: boolean; width: number }> = {
    Colonne: { side: 'right', ratio: 1, round: true, width: 112 }, Classique: { side: 'center', ratio: 0.8, round: false, width: 96 },
    'Latéral': { side: 'left', ratio: 1, round: true, width: 136 }, Bandeau: { side: 'right', ratio: 1, round: true, width: 118 },
    Filet: { side: 'left', ratio: 0.8, round: false, width: 100 }, Compact: { side: 'right', ratio: 1, round: false, width: 84 },
  };
  const classes: Record<string, RegExp> = { Colonne: /t-colonne$/, Classique: /t-classique/, 'Latéral': /t-lateral/, Bandeau: /v-bandeau/, Filet: /v-filet/, Compact: /v-compact/ };
  for (const model of MODELS) {
    if (['Colonne', 'Classique', 'Latéral'].includes(model)) await button(model).click();
    else {
      await open('/modeles');
      await page.locator(`.tpl a[href*="modele=${model.toLowerCase()}&"]`).click();
      await page.getByRole('dialog').getByRole('button', { name: 'Appliquer à ce CV' }).click();
    }
    await saved();
    await expect(sheetPhoto()).toHaveCount(1);
    await expect(page.locator('[data-cv-live] .cv-fit > .cv').first()).toHaveClass(classes[model]!);
    expect(await layout(), model).toEqual({ hits: [], inside: true, ...shapes[model]! });
    if (SHOTS) await page.locator('[data-cv-live] .cv-page').first().screenshot({ path: `${SHOTS}/modele-${model}.png` });

    const pdf = await pdfContent(await exportFile('PDF'));
    expect(pdf.images, `PDF ${model}`).toBe(1);
    expect(pdf.text, `PDF ${model}`).toContain('Zoé Lefèvre');

    const zip = await JSZip.loadAsync(await exportFile('Word'));
    const media = Object.keys(zip.files).filter((f) => f.startsWith('word/media/') && !zip.files[f]!.dir);
    expect(media, `Word ${model}`).toHaveLength(1);
    const meta = await sharp(await zip.file(media[0]!)!.async('nodebuffer')).metadata();
    expect([meta.format, meta.hasAlpha, meta.width! / meta.height!], `Word ${model}`).toEqual(['png', true, shapes[model]!.ratio]);
    const xml = await zip.file('word/document.xml')!.async('string');
    /* Habillée par le texte, sauf quand elle a sa place à elle (au-dessus du nom ou dans un aplat de couleur). */
    expect(xml.includes('<wp:anchor'), `Word ${model}`).toBe(['Colonne', 'Filet', 'Compact'].includes(model));
  }
});

test('sur un CV de plusieurs pages, la photo n’apparaît que sur la première', async () => {
  test.slow();
  const bullets = (from: number) => Array.from({ length: 28 }, (_, i) => `Repère ${from + i} : amélioré un processus métier détaillé, puis documenté pour les équipes`).join('\n');
  const area = page.getByRole('textbox', { name: 'Réalisations (une par ligne)', exact: true });
  await area.first().fill(bullets(0));
  await button('Ajouter une expérience').click();
  await area.last().fill(bullets(28));
  await saved();
  await open('/modeles');
  await page.locator('.tpl a[href*="modele=bandeau&"]').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Appliquer à ce CV' }).click();
  for (const model of ['Bandeau', 'Latéral', 'Classique']) {
    if (model !== 'Bandeau') await button(model).click();
    await saved();
    const pages = page.locator('[data-cv-live] .cv-page');
    await expect.poll(() => pages.count()).toBeGreaterThan(1);
    await expect(sheetPhoto()).toHaveCount(1);
    await expect(pages.first().locator('.ph')).toHaveCount(1);
    const file = await exportFile('PDF');
    if (SHOTS) writeFileSync(`${SHOTS}/long-${model}.pdf`, file);
    const pdf = await pdfContent(file);
    expect(pdf.images, model).toBe(1);
    for (let i = 0; i < 56; i++) expect(pdf.text).toContain(`Repère ${i} :`);
  }
});

test('masquée, la photo disparaît de l’aperçu et des exports mais reste enregistrée', async () => {
  await page.getByLabel('Afficher sur ce CV').uncheck();
  await expect(sheetPhoto()).toHaveCount(0);
  await expect(page.getByLabel('Afficher sur ce CV')).toBeEnabled();
  expect((await pdfContent(await exportFile('PDF'))).images).toBe(0);
  const zip = await JSZip.loadAsync(await exportFile('Word'));
  expect(Object.keys(zip.files).some((f) => f.startsWith('word/media/'))).toBe(false);
  await page.reload();
  await expect(page.getByLabel('Afficher sur ce CV')).not.toBeChecked();
  await page.getByLabel('Afficher sur ce CV').check();
  await expect(sheetPhoto()).toHaveCount(1);
});

test('recadrer, remplacer, puis retrouver la photo dans les documents', async () => {
  const address = () => sheetPhoto().getAttribute('src');
  const first = await address();
  await button('Recadrer').click();
  await page.getByLabel('Agrandissement').fill('2');
  await confirmCrop();
  await expect.poll(address).not.toBe(first);
  const second = await address();
  await choose('autre.png', await portrait(800, 800, 'png'), 'image/png');
  await confirmCrop();
  await expect.poll(address).not.toBe(second);
  const stored = await (await context.request.get(`${ORIGIN}${await address()}`)).body();
  expect(stored.includes(MARK)).toBe(false);
  await open('/documents');
  await expect(page.locator('.doc .paper .ph')).toHaveCount(1);
});

test('ni un autre compte, ni un visiteur, ni un autre site n’atteignent la photo', async ({ browser }) => {
  const url = `${ORIGIN}/api/cv/${id}/photo`;
  const upload = { multipart: { file: { name: 'x.jpg', mimeType: 'image/jpeg', buffer: portraitFile }, cx: '0.5', cy: '0.5', zoom: '1' } };
  const other = await account(browser, 'curieux-photo');
  const anonymous = await browser.newContext();
  const headers = { origin: ORIGIN };
  for (const [who, status] of [[other, 404], [anonymous, 401]] as const) {
    expect((await who.request.get(url)).status()).toBe(status);
    expect((await who.request.get(`${url}?source=1`)).status()).toBe(status);
    expect((await who.request.post(url, { headers, ...upload })).status()).toBe(status);
    expect((await who.request.patch(url, { headers, data: { shown: false } })).status()).toBe(status);
    expect((await who.request.delete(url, { headers })).status()).toBe(status);
  }
  /* La session du propriétaire ne suffit pas si la demande vient d'ailleurs. */
  for (const foreign of [{ origin: 'https://exemple.invalid' }, {} as Record<string, string>]) {
    expect((await context.request.delete(url, { headers: foreign })).status()).toBe(403);
    expect((await context.request.post(url, { headers: foreign, ...upload })).status()).toBe(403);
  }
  const still = await context.request.get(url);
  expect([still.status(), still.headers()['content-type'], still.headers()['cache-control']]).toEqual([200, 'image/jpeg', 'private, no-store']);
  await other.close();
  await anonymous.close();
});

test('la suppression est confirmée et définitive', async () => {
  await open(`/createur?cv=${id}`);
  await button('Supprimer').click();
  await expect(page.getByRole('dialog')).toContainText('définitivement');
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer la photo' }).click();
  await expect(sheetPhoto()).toHaveCount(0);
  expect((await context.request.get(`${ORIGIN}/api/cv/${id}/photo?source=1`)).status()).toBe(404);
  await page.reload();
  await expect(button('Ajouter une photo')).toBeVisible();
});
