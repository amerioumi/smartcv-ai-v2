/* PDF produit par un navigateur sans interface qui affiche la page d'impression de l'application :
   même gabarit que l'aperçu, texte sélectionnable. Un seul rendu à la fois pour ménager la mémoire. */
import 'server-only';
import { createHash } from 'node:crypto';
import { chromium, type Browser } from 'playwright-core';
import { getEnv } from '@/server/env';
import { launchOptions } from '@/server/pdf-browser';

const MAX_WAITING = 5;
/* Une personne ne peut pas occuper toute la file : deux exports à la fois (en cours ou en attente). */
const MAX_PER_OWNER = 2;
const owners = new Map<string, number>();
const IDLE_MS = 60_000;

let browser: Promise<Browser> | undefined;
let queue: Promise<unknown> = Promise.resolve();
let waiting = 0;
let idle: NodeJS.Timeout | undefined;

export class PdfBusy extends Error {}

async function launch() {
  const env = getEnv();
  const instance = await chromium.launch(await launchOptions(env.PDF_BROWSER_CHANNEL, env.CHROMIUM_PACK_URL));
  instance.on('disconnected', () => { browser = undefined; });
  return instance;
}

async function render(path: string, cookie: string): Promise<Buffer> {
  clearTimeout(idle);
  const env = getEnv();
  const base = new URL(env.PDF_BASE_URL ?? env.APP_URL);
  browser ??= launch().catch((error: unknown) => { browser = undefined; throw error; });
  /* La session du demandeur, pour que la page d'impression applique les mêmes contrôles d'accès. */
  const context = await (await browser).newContext({ viewport: { width: 794, height: 1123 }, extraHTTPHeaders: { cookie } });
  try {
    /* Rien d'autre que notre propre application. */
    await context.route('**/*', (route) => (new URL(route.request().url()).origin === base.origin ? route.continue() : route.abort()));
    const page = await context.newPage();
    const response = await page.goto(new URL(path, base).href, { timeout: 20_000 });
    if (!response?.ok() || new URL(page.url()).pathname !== path) throw new Error(`Page d’impression inaccessible (${response?.status()})`);
    await page.locator('.print-root[data-ready]').waitFor({ timeout: 20_000 });
    return await page.pdf({ preferCSSPageSize: true, printBackground: true, tagged: true });
  } finally {
    await context.close();
    idle = setTimeout(() => { void browser?.then((b) => b.close()).catch(() => undefined); browser = undefined; }, IDLE_MS);
    idle.unref();
  }
}

export function renderPdf(path: string, cookie: string): Promise<Buffer> {
  const owner = createHash('sha256').update(cookie).digest('hex');
  if (waiting >= MAX_WAITING || (owners.get(owner) ?? 0) >= MAX_PER_OWNER) return Promise.reject(new PdfBusy());
  waiting++;
  owners.set(owner, (owners.get(owner) ?? 0) + 1);
  const job = queue.then(() => render(path, cookie)).finally(() => {
    waiting--;
    const left = (owners.get(owner) ?? 1) - 1;
    if (left > 0) owners.set(owner, left); else owners.delete(owner);
  });
  queue = job.catch(() => undefined);
  return job;
}
