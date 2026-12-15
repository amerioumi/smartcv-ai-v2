/* Les fonctions de l'assistant dans le navigateur, avec le simulateur : aucun appel à un prestataire. */
import { readFileSync } from 'node:fs';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import JSZip from 'jszip';
import pg from 'pg';
import { extractText, getDocumentProxy } from 'unpdf';
import { codeIn, waitForMail } from '../support/outbox';

test.describe.configure({ mode: 'serial' });

const run = Date.now().toString(36);
const ORIGIN = 'http://localhost:3100';
const OFFER = 'Product Designer\nNous recherchons une personne maîtrisant Figma, le prototypage et la recherche utilisateur. La connaissance de Webflow est attendue.';
const CV = {
  name: 'Zoé Lefèvre', title: 'Designer produit', email: 'zoe@example.com', phone: '06 12 34 56 78', city: 'Lyon', summary: '',
  experiences: [{ role: 'Designer produit', company: 'Atelier Nord', period: '2021 – 2025', bullets: 'je refonds le parcours d’inscription\nje vais gerer les ateliers avec l’equipe' }],
  education: [{ degree: 'Licence de design', school: 'École fictive', period: '2018 – 2021' }],
  skills: 'Photoshop, Figma, Prototypage',
};

let context: BrowserContext;
let page: Page;
let other: BrowserContext;
let cvId: string;
let mineEmail: string;

async function account(browser: import('@playwright/test').Browser, who: string) {
  const fresh = await browser.newContext({ acceptDownloads: true });
  const email = `${who}-${run}@test.local`;
  const headers = { origin: ORIGIN };
  await fresh.request.post(`${ORIGIN}/api/auth/sign-up/email`, { headers, data: { name: 'Zoé Lefèvre', email, password: 'Un-mot-de-passe-solide-1', acceptTerms: true } });
  const otp = codeIn(await waitForMail(email, /Confirmez/));
  expect((await fresh.request.post(`${ORIGIN}/api/auth/email-otp/verify-email`, { headers, data: { email, otp } })).ok()).toBe(true);
  return { fresh, email };
}

/* Un CV déposé directement en base : sa saisie est déjà vérifiée par les tests du créateur. */
async function seed(email: string): Promise<string> {
  const db = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try {
    const user = (await db.query('select id from "user" where email = $1', [email])).rows[0].id as string;
    await db.query('begin');
    await db.query("select set_config('app.user_id', $1, true)", [user]);
    const { rows } = await db.query("insert into cv (user_id, name, model, accent, content) values ($1, 'CV — Zoé', 'colonne', '#1f5fd6', $2) returning id", [user, JSON.stringify(CV)]);
    await db.query('commit');
    return rows[0].id as string;
  } finally {
    await db.end();
  }
}

async function open(route: string, target: Page = page) {
  await target.goto(route);
  await target.waitForFunction(() => Object.keys(document.querySelector('button') ?? {}).some((k) => k.startsWith('__react')));
}
const button = (name: string) => page.getByRole('button', { name, exact: true });
const dialog = () => page.getByRole('dialog');
const field = (label: string) => page.getByRole('textbox', { name: label, exact: true });
const saved = () => expect(page.locator('.hello .muted')).toHaveText('Enregistré', { timeout: 15_000 });

/* SHOTS=dossier : garde des captures des écrans remplis, pour les relire à l'œil. */
const shot = async (name: string) => {
  if (!process.env.SHOTS) return;
  await page.waitForTimeout(1500);
  await page.screenshot({ path: `${process.env.SHOTS}/${name}.png`, fullPage: true });
};

async function download(format: 'PDF' | 'Word') {
  await button('Exporter').click();
  const [file] = await Promise.all([page.waitForEvent('download', { timeout: 60_000 }), dialog().getByRole('button', { name: format }).click()]);
  return { name: file.suggestedFilename(), data: readFileSync(await file.path()) };
}

test.beforeAll(async ({ browser }) => {
  const mine = await account(browser, 'ia');
  context = mine.fresh;
  mineEmail = mine.email;
  cvId = await seed(mine.email);
  other = (await account(browser, 'ia-autre')).fresh;
  page = await context.newPage();
});
test.afterAll(async () => { await context.close(); await other.close(); });

test('rien n’est traité sans accord, puis chaque proposition se choisit', async () => {
  await open(`/createur?cv=${cvId}`);
  const assistant = page.locator('[data-assistant]');
  await expect(assistant).toContainText('simulation');
  await assistant.getByRole('button', { name: 'Améliorer les descriptions' }).click();
  await expect(dialog()).toContainText('rien ne quitte l’application');
  await dialog().getByRole('button', { name: 'Pas maintenant' }).click();
  await expect(dialog()).toHaveCount(0);

  await assistant.getByRole('button', { name: 'Améliorer les descriptions' }).click();
  await dialog().getByRole('button', { name: 'J’autorise' }).click();
  const items = dialog().locator('[data-suggestion]');
  await expect(items).toHaveCount(2);
  await shot('assistant');
  /* La première est modifiée avant d'être acceptée, la seconde refusée. */
  await items.nth(0).getByRole('button', { name: 'Modifier' }).click();
  await items.nth(0).getByRole('textbox').fill('Refonte du parcours d’inscription');
  await items.nth(0).getByRole('button', { name: 'Accepter' }).click();
  await items.nth(1).getByRole('button', { name: 'Refuser' }).click();
  await dialog().getByRole('button', { name: 'Fermer' }).click();
  await saved();
  const bullets = page.locator('[data-cv-live] .cv-fit > .cv li');
  await expect(bullets.first()).toHaveText('Refonte du parcours d’inscription');
  await expect(bullets.nth(1)).toHaveText('je vais gerer les ateliers avec l’equipe');

  await assistant.getByRole('button', { name: 'Corriger l’orthographe' }).click();
  const fix = dialog().locator('[data-suggestion]').filter({ hasText: 'équipe' });
  await fix.getByRole('button', { name: 'Accepter' }).click();
  await dialog().getByRole('button', { name: 'Fermer' }).click();
  await saved();
  await expect(bullets.nth(1)).toContainText('gérer les ateliers avec l’équipe');
});

test('adaptation : écarts repérés, choix, comparaison, copie et scores recalculés', async () => {
  await open('/adaptation');
  await field('Texte de l’annonce').fill('Trop court');
  await button('Analyser l’offre').click();
  await expect(page.locator('.error')).toContainText('annonce plus complète');
  await field('Texte de l’annonce').fill(OFFER);
  await button('Analyser l’offre').click();
  const terms = page.locator('[data-terms] .chip');
  await expect(terms.filter({ hasText: /Webflow/i })).toHaveClass(/warn/);
  await expect(terms.filter({ hasText: /Figma/i })).toHaveClass(/good/);

  await button('Proposer des reformulations').click();
  const items = page.locator('[data-suggestion]');
  await expect(items.first()).toBeVisible();
  /* Aucune proposition n'ajoute l'exigence que le CV ne montre pas. */
  for (const text of await page.locator('[data-suggestion] ins').allTextContents()) expect(text).not.toContain('Webflow');
  await items.first().getByRole('button', { name: 'Accepter' }).click();
  await shot('adaptation');
  await button('Comparer les versions').click();
  await expect(dialog().locator('figure')).toHaveCount(2);
  await shot('comparaison');
  await dialog().getByRole('button', { name: 'Fermer' }).click();
  await button('Enregistrer la version adaptée').click();
  await expect(dialog().getByRole('status')).toContainText(/Score ATS technique : \d+ avant, \d+ après/, { timeout: 90_000 });
  await open('/documents');
  await expect(page.locator('article.doc')).toHaveCount(2);
  /* Point de consolidation de la phase 4 : les boutons d'une carte ne se touchent ni ne débordent. */
  for (const width of [390, 820, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const gap = await page.locator('article.doc').first().evaluate((card) => {
      const edge = card.getBoundingClientRect();
      const boxes = [...card.querySelectorAll('.wrapline:last-child > *')].map((b) => b.getBoundingClientRect());
      const gaps = boxes.flatMap((a, i) => boxes.slice(i + 1).map((b) => Math.max(b.left - a.right, a.left - b.right, b.top - a.bottom, a.top - b.bottom)));
      return boxes.every((b) => b.left >= edge.left && b.right <= edge.right) ? Math.min(...gaps) : -1;
    });
    expect(gap, `largeur ${width}`).toBeGreaterThanOrEqual(4);
    await shot(`documents-${width}`);
  }
  await page.setViewportSize({ width: 1280, height: 720 });
});

test('lettre : générée, corrigée, enregistrée, exportée en PDF et Word', async () => {
  await open('/lettres');
  await field('Entreprise').fill('Studio Lumen');
  await field('Poste').fill('Product Designer');
  await field('Destinataire').fill('Madame Martin');
  /* Les intitulés « Ton » et « Longueur » ne collent pas à leurs boutons. */
  for (const name of ['Ton', 'Longueur']) {
    /* Les deux positions sont lues au même instant : la carte est encore en train d'apparaître. */
    const gap = await page.getByRole('group', { name, exact: true }).evaluate((g) => g.getBoundingClientRect().top - g.previousElementSibling!.getBoundingClientRect().bottom);
    expect(gap, name).toBeGreaterThanOrEqual(4);
  }
  await button('Chaleureux').click();
  await button('Générer la lettre').click();
  const sheet = field('Texte de la lettre, modifiable');
  await expect(sheet).toContainText('Madame Martin,');
  await expect(sheet).toContainText('Zoé Lefèvre');
  await sheet.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type(' Post-scriptum ajouté à la main.');
  await button('Enregistrer').click();
  await expect(page).toHaveURL(/\/lettres\?lettre=/);
  await page.reload();
  await expect(sheet).toContainText('Post-scriptum ajouté à la main.');
  await shot('lettre');

  const pdf = await download('PDF');
  expect(pdf.name).toContain('Studio Lumen');
  const text = (await extractText(await getDocumentProxy(new Uint8Array(pdf.data)), { mergePages: true })).text;
  expect(text).toContain('Madame Martin');
  expect(text).toContain('Post-scriptum');
  const word = await download('Word');
  const xml = await (await JSZip.loadAsync(word.data)).file('word/document.xml')!.async('string');
  expect(xml).toContain('Madame Martin');
  expect(xml).toContain('Post-scriptum');

  const id = new URL(page.url()).searchParams.get('lettre')!;
  for (const format of ['pdf', 'word']) expect((await other.request.get(`${ORIGIN}/api/letters/${id}/${format}`)).status()).toBe(404);
  await open('/documents');
  await button('Lettres').click();
  await expect(page.locator('article.doc')).toContainText('Lettre — Studio Lumen');
});

test('entretien : questions, réponse, retour, bilan et historique', async () => {
  await open('/entretiens');
  await field('Entreprise (facultatif)').fill('Studio Lumen');
  await button('Préparer mes questions').click();
  await expect(page.locator('.chip', { hasText: 'Question 1 sur 5' })).toBeVisible();
  await field('Votre réponse').fill('Trop court');
  await button('Obtenir un retour').click();
  await expect(page.locator('.error')).toHaveText('Écrivez au moins une phrase complète.');
  await field('Votre réponse').fill('Je dirige des refontes depuis 4 ans, avec un résultat mesuré à chaque fois.');
  await button('Obtenir un retour').click();
  await expect(page.locator('[data-feedback]')).toContainText('sur 5');
  await expect(page.locator('.ring-label b')).toHaveText('20 %');
  await button('Faire le bilan').click();
  await expect(page.locator('[data-report]')).toContainText('1 réponse(s) travaillée(s)');
  await shot('entretien');
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('entretien-mobile');
  await page.setViewportSize({ width: 1280, height: 720 });

  await page.reload();
  await page.getByRole('list', { name: 'Entretiens enregistrés' }).getByRole('button').click();
  await expect(field('Votre réponse')).toHaveValue(/Je dirige des refontes/);
  await expect(page.locator('[data-report]')).toContainText('1 réponse(s) travaillée(s)');
});

test('sur mobile, aucun écran ne déborde et la barre du bas ne cache rien', async () => {
  await page.setViewportSize({ width: 390, height: 844 });
  for (const route of ['/adaptation', '/lettres', '/entretiens', '/documents', '/profil', `/createur?cv=${cvId}`]) {
    await open(route);
    const bad = await page.evaluate(async () => {
      const wide = document.documentElement.scrollWidth - window.innerWidth;
      window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
      const bar = document.querySelector('nav.rail')!.getBoundingClientRect();
      const last = [...document.querySelectorAll('div.app > *')].filter((n) => !n.matches('nav, dialog, script') && n.getBoundingClientRect().height > 0).pop()!;
      if (!last) throw new Error('aucun contenu');
      return { wide, hidden: Math.round(last.getBoundingClientRect().bottom - bar.top), who: `${last.tagName}.${last.className}`, pos: `${getComputedStyle(last).position}, défilement ${Math.round(scrollY)}/${document.documentElement.scrollHeight}, barre ${Math.round(bar.top)}-${Math.round(bar.bottom)}, bas du contenu ${Math.round(last.getBoundingClientRect().bottom)}` };
    });
    expect(bad.wide, `${route} : défilement horizontal`).toBeLessThanOrEqual(0);
    expect(bad.hidden, `${route} : contenu sous la barre du bas (${bad.who}, ${bad.pos})`).toBeLessThanOrEqual(0);
    /* La fenêtre telle qu'on la voit au bas de la page, et non la page entière : la barre est fixe. */
    if (process.env.SHOTS) await page.waitForTimeout(1500);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/mobile${route.split('?')[0]!.replace('/', '-')}.png` });
  }
  await page.setViewportSize({ width: 1280, height: 720 });
});

test('la consommation est visible, et retirer l’accord redemande l’autorisation', async () => {
  await open('/profil#confidentialite');
  await expect(page.locator('[data-usage]')).toContainText('sur 40');
  await expect(page.getByRole('list', { name: 'Détail du mois par fonction' })).toContainText('Lettre de motivation');
  await shot('consommation');
  await page.getByRole('switch', { name: /Autoriser l’envoi/ }).or(page.getByRole('checkbox', { name: /Autoriser l’envoi/ })).click();
  await expect(page.locator('.toast')).toHaveText('Accord retiré.');
  await open(`/createur?cv=${cvId}`);
  await page.locator('[data-assistant]').getByRole('button', { name: 'Proposer un résumé' }).click();
  await expect(dialog()).toContainText('J’autorise');
});

test('correction : chaque champ du CV est relu, les corrections acceptées sont enregistrées au bon endroit', async () => {
  /* Une faute dans chacun des champs, saisie sans attendre l'enregistrement automatique. */
  const faulty = {
    name: 'Zoé Lefèvre', title: 'Designer experience', email: 'zoe@example.com', phone: '06 12 34 56 78', city: 'Lyon',
    summary: 'Une equipe de creation',
    experiences: [{ role: 'Chef de creation', company: 'Atelier Nord', period: '2021 – aujourdhui', bullets: 'gerer le reseau' }],
    education: [{ degree: 'Master creation', school: 'École fictive', period: '2018 – 2021' }],
    skills: 'Gestion de reseau', languages: 'Francais (natif)', certifications: 'Certificat creation',
    extras: [{ title: 'Experience', text: 'equipe associative' }],
  };
  const read = async () => {
    const db = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
    await db.connect();
    try {
      await db.query('begin');
      const user = (await db.query('select id from "user" where email = $1', [mineEmail])).rows[0].id as string;
      await db.query("select set_config('app.user_id', $1, true)", [user]);
      return (await db.query('select content from cv where id = $1', [cvId])).rows[0].content as typeof faulty;
    } finally { await db.end(); }
  };
  const db = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL });
  await db.connect();
  try {
    await db.query('begin');
    const user = (await db.query('select id from "user" where email = $1', [mineEmail])).rows[0].id as string;
    await db.query("select set_config('app.user_id', $1, true)", [user]);
    await db.query('update cv set content = $2 where id = $1', [cvId, JSON.stringify(faulty)]);
    await db.query('commit');
  } finally { await db.end(); }

  await open(`/createur?cv=${cvId}`);
  /* Dernière modification faite à l'écran, juste avant la demande : elle doit être prise en compte. */
  const profil = page.locator('details.acc', { has: page.locator('summary', { hasText: 'Profil' }) });
  if (!(await profil.evaluate((el) => (el as HTMLDetailsElement).open))) await profil.locator('summary').click();
  await field('Résumé').fill('Une equipe de creation et de reseau');
  const assistant = page.locator('[data-assistant]');
  await assistant.getByRole('button', { name: 'Corriger l’orthographe' }).click();
  /* L'accord a été retiré par le test précédent : il est redemandé. */
  await dialog().getByRole('button', { name: 'J’autorise' }).click();
  const items = dialog().locator('[data-suggestion]');
  await expect(items.first()).toBeVisible();
  expect(await items.count()).toBeGreaterThanOrEqual(10);
  await expect(dialog().locator('[data-empty]')).toHaveCount(0);
  const accepts = items.getByRole('button', { name: 'Accepter' });
  for (let left = await accepts.count(); left > 0; left = await accepts.count()) { await accepts.first().click(); await expect(accepts).toHaveCount(left - 1); }
  await dialog().getByRole('button', { name: 'Fermer' }).click();
  await saved();

  await expect.poll(async () => (await read()).title).toBe('Designer expérience');
  const cv = await read();
  expect(cv.summary).toBe('Une équipe de création et de réseau');
  expect(cv.experiences[0]).toMatchObject({ role: 'Chef de création', company: 'Atelier Nord', period: '2021 – aujourd’hui' });
  expect(cv.experiences[0]!.bullets).toContain('érer le réseau');
  expect(cv.education[0]).toMatchObject({ degree: 'Master création', school: 'École fictive' });
  expect(cv.skills).toBe('Gestion de réseau');
  expect(cv.languages).toBe('Français (natif)');
  expect(cv.certifications).toContain('création');
  expect(cv.extras![0]).toMatchObject({ title: 'Expérience' });
  expect(cv.extras![0]!.text).toContain('équipe');
  expect([cv.name, cv.email, cv.phone, cv.city]).toEqual([faulty.name, faulty.email, faulty.phone, faulty.city]);
});
