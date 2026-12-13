/* Le parcours complet d'un compte réel, dans le navigateur, avec les e-mails de la boîte locale. */
import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { codeIn, waitForMail } from '../support/outbox';
import { totp } from '../support/totp';

const run = Date.now().toString(36);
const EMAIL = `parcours-${run}@test.local`;
const NEW_EMAIL = `parcours-${run}-nouveau@test.local`;
const FIRST = 'Premier-mot-de-passe-1';
const SECOND = 'Deuxieme-mot-de-passe-2';
const THIRD = 'Troisieme-mot-de-passe-3';

test.describe.configure({ mode: 'serial' });

let page: Page;
let secret = '';
let backupCode = '';
test.beforeAll(async ({ browser }) => { page = await browser.newPage(); });
test.afterAll(async () => { await page.close(); });

async function open(target: Page, route: string) {
  /* Un simple changement d'ancre ne recharge rien : on veut les données à jour. */
  await target.goto('about:blank');
  await target.goto(route);
  await target.waitForFunction(() => Object.keys(document.querySelector('button') ?? {}).some((k) => k.startsWith('__react')));
}
const button = (name: string) => page.getByRole('button', { name, exact: true });
const error = () => page.locator('.error:not(:empty)').first();
const dialog = () => page.getByRole('dialog');
const toast = () => page.locator('.toast');

async function typeCode(code: string) {
  for (let i = 0; i < 6; i++) await page.getByLabel(`Chiffre ${i + 1}`).fill(code[i]!);
}

async function signIn(email: string, password: string) {
  await open(page, '/connexion');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.locator('input[name=password]').fill(password);
  await button('Se connecter').click();
}

async function signOut() {
  await open(page, '/profil');
  await button('Se déconnecter').click();
  await expect(page).toHaveURL('/connexion');
}

test('une page privée renvoie un visiteur à la connexion', async ({ request }) => {
  for (const route of ['/tableau-de-bord', '/profil', '/documents', '/createur']) {
    const response = await request.get(route, { maxRedirects: 0 });
    expect(response.status(), route).toBe(307);
    expect(response.headers()['location']).toContain('/connexion?suite=');
  }
  /* Un cookie inventé passe le tri rapide, mais le contrôle en base ne livre rien. */
  const forged = await request.get('/profil', { headers: { cookie: 'smartcv.session_token=faux.faux' } });
  expect(await forged.text()).not.toContain('Zone sensible');
  expect((await request.get('/api/compte/export')).status()).toBe(401);
});

test('inscription puis vérification de l’adresse', async () => {
  await open(page, '/inscription');
  await page.getByLabel('Prénom et nom').fill('Sacha Martin');
  await page.getByLabel('Adresse e-mail').fill(EMAIL);
  await page.locator('input[name=password]').fill(FIRST);
  await expect(page.locator('[data-level]')).toHaveText('Excellent');
  await button('Créer mon compte').click();
  await expect(error()).toHaveText('Acceptez les conditions pour continuer.');
  await page.locator('input[name=cgu]').check();
  await button('Créer mon compte').click();
  await expect(page).toHaveURL('/verification-email');
  await expect(page.getByText(EMAIL)).toBeVisible();
  await typeCode('000000');
  await button('Vérifier').click();
  await expect(error()).toHaveText('Code incorrect ou expiré.');
  await typeCode(codeIn(await waitForMail(EMAIL, /Confirmez votre adresse/)));
  await button('Vérifier').click();
  await page.getByRole('link', { name: 'Ouvrir le tableau de bord' }).click();
  await expect(page.getByRole('heading', { name: 'Bonjour Sacha' })).toBeVisible();
});

test('profil enregistré et conservé après déconnexion', async () => {
  await open(page, '/profil');
  await page.getByLabel('Ville').fill('Nantes');
  await page.getByLabel('Poste visé').fill('Cheffe de projet');
  await button('Enregistrer').click();
  await expect(toast()).toHaveText('Modifications enregistrées.');
  await signOut();
  await page.goto('/profil');
  await expect(page).toHaveURL('/connexion?suite=%2Fprofil');
  await signIn(EMAIL, FIRST);
  await expect(page).toHaveURL('/tableau-de-bord');
  await open(page, '/profil');
  await expect(page.getByLabel('Ville')).toHaveValue('Nantes');
  await expect(page.getByLabel('Poste visé')).toHaveValue('Cheffe de projet');
});

test('le thème suit le compte sur un autre appareil', async ({ browser }) => {
  await open(page, '/profil');
  await button('Passer au mode clair').click();
  await page.waitForTimeout(800);
  const other = await browser.newPage();
  await open(other, '/connexion');
  await other.getByLabel('Adresse e-mail').fill(EMAIL);
  await other.locator('input[name=password]').fill(FIRST);
  await other.getByRole('button', { name: 'Se connecter' }).click();
  await expect(other).toHaveURL('/tableau-de-bord');
  await expect(other.locator('html')).toHaveAttribute('data-theme', 'light');
  await other.close();
});

test('changement de mot de passe et déconnexion des autres appareils', async ({ browser }) => {
  const other = await browser.newPage();
  await open(other, '/connexion');
  await other.getByLabel('Adresse e-mail').fill(EMAIL);
  await other.locator('input[name=password]').fill(FIRST);
  await other.getByRole('button', { name: 'Se connecter' }).click();
  await expect(other).toHaveURL('/tableau-de-bord');

  await open(page, '/profil#securite');
  await page.getByLabel('Mot de passe actuel').fill('mauvais-mot-de-passe');
  await page.getByLabel('Nouveau', { exact: true }).fill(SECOND);
  await page.getByLabel('Confirmation').fill(SECOND);
  await button('Mettre à jour').click();
  await expect(error()).toHaveText('Mot de passe incorrect.');
  await page.getByLabel('Mot de passe actuel').fill(FIRST);
  await button('Mettre à jour').click();
  await expect(toast()).toContainText('Mot de passe mis à jour');

  await other.goto('/documents');
  await expect(other).toHaveURL(/\/connexion/);
  await other.close();
});

test('un appareil peut être déconnecté depuis la liste', async ({ browser }) => {
  const other = await browser.newPage();
  await open(other, '/connexion');
  await other.getByLabel('Adresse e-mail').fill(EMAIL);
  await other.locator('input[name=password]').fill(SECOND);
  await other.getByRole('button', { name: 'Se connecter' }).click();
  await expect(other).toHaveURL('/tableau-de-bord');
  await open(page, '/profil#securite');
  await expect(page.getByRole('button', { name: 'Déconnecter', exact: true })).toHaveCount(1);
  await button('Déconnecter').click();
  await expect(toast()).toHaveText('Appareil déconnecté.');
  await other.goto('/profil');
  await expect(other).toHaveURL(/\/connexion/);
  await other.close();
});

test('double authentification : activation, connexion, code de secours', async () => {
  await open(page, '/profil#securite');
  await page.getByRole('switch', { name: /Double authentification/ }).click();
  await dialog().getByLabel('Mot de passe').fill(SECOND);
  await dialog().getByRole('button', { name: 'Continuer' }).click();
  await expect(dialog().getByAltText('Code QR d’association')).toBeVisible();
  secret = (await dialog().locator('[data-secret]').innerText()).trim();
  await typeCode(totp(secret));
  await dialog().getByRole('button', { name: 'Activer' }).click();
  await expect(dialog().locator('.codes li')).toHaveCount(10);
  backupCode = (await dialog().locator('.codes li').first().innerText()).trim();
  await dialog().getByRole('button', { name: 'J’ai noté mes codes' }).click();
  await expect(page.getByRole('switch', { name: /Double authentification/ })).toBeChecked();

  await signOut();
  await signIn(EMAIL, SECOND);
  await expect(page).toHaveURL(/double-authentification/);
  await page.goto('/profil');
  await expect(page).toHaveURL(/\/connexion/);
  await signIn(EMAIL, SECOND);
  await expect(page).toHaveURL(/double-authentification/);
  await typeCode(totp(secret));
  await button('Vérifier').click();
  await expect(page).toHaveURL('/tableau-de-bord');

  await signOut();
  await signIn(EMAIL, SECOND);
  await button('Utiliser un code de secours').click();
  await page.getByLabel('Code de secours').fill(backupCode);
  await button('Vérifier').click();
  await expect(page).toHaveURL('/tableau-de-bord');
});

test('double authentification : désactivation par mot de passe', async () => {
  await open(page, '/profil#securite');
  await page.getByRole('switch', { name: /Double authentification/ }).click();
  await dialog().getByLabel('Mot de passe').fill(SECOND);
  await dialog().getByRole('button', { name: 'Continuer' }).click();
  await expect(toast()).toHaveText('Double authentification désactivée.');
  await expect(page.getByRole('switch', { name: /Double authentification/ })).not.toBeChecked();
});

test('changement d’adresse confirmé par un code envoyé à la nouvelle', async () => {
  await open(page, '/profil#securite');
  await page.getByLabel('Nouvelle adresse').fill(NEW_EMAIL);
  await page.locator('input[name=password]').last().fill(SECOND);
  await button('Changer d’adresse').click();
  await expect(page.getByText(`Saisissez le code envoyé à`)).toBeVisible();
  await typeCode(codeIn(await waitForMail(NEW_EMAIL, /nouvelle adresse/)));
  await button('Confirmer').click();
  await expect(toast()).toHaveText('Adresse e-mail modifiée.');
  await expect(page.getByText(`Adresse actuelle : ${NEW_EMAIL}`)).toBeVisible();
  await waitForMail(EMAIL, /Sécurité/);
});

test('mot de passe oublié', async () => {
  await signOut();
  await open(page, '/mot-de-passe');
  await page.getByLabel('Adresse e-mail').fill(NEW_EMAIL);
  await button('Envoyer le code').click();
  await expect(page.getByRole('heading', { name: 'Vérifiez votre boîte mail' })).toBeVisible();
  await typeCode(codeIn(await waitForMail(NEW_EMAIL, /Réinitialisez/)));
  await button('Vérifier').click();
  await page.locator('input[name=a]').fill(THIRD);
  await page.locator('input[name=b]').fill(THIRD);
  await button('Enregistrer').click();
  await expect(page.getByRole('heading', { name: 'C’est fait' })).toBeVisible();
  await signIn(NEW_EMAIL, SECOND);
  await expect(error()).toHaveText('Adresse ou mot de passe incorrect.');
  await signIn(NEW_EMAIL, THIRD);
  await expect(page).toHaveURL('/tableau-de-bord');
});

test('consentement, export puis suppression du compte', async () => {
  await open(page, '/profil#confidentialite');
  const consent = page.getByRole('switch', { name: /assistant IA/ });
  await expect(consent).not.toBeChecked();
  await consent.click();
  await expect(toast()).toHaveText('Accord enregistré.');

  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('link', { name: 'Exporter mes données' }).click()]);
  const data = JSON.parse(readFileSync((await download.path())!, 'utf8'));
  expect(data.account.email).toBe(NEW_EMAIL);
  expect(data.profile.city).toBe('Nantes');
  expect(data.consents.some((c: { kind: string; granted: boolean }) => c.kind === 'ai' && c.granted)).toBe(true);

  await button('Supprimer mon compte').click();
  const confirm = dialog().getByRole('button', { name: 'Supprimer définitivement' });
  await expect(confirm).toBeDisabled();
  await dialog().getByLabel('Confirmation').fill('SUPPRIMER');
  await dialog().getByLabel('Mot de passe').fill('mauvais-mot-de-passe');
  await confirm.click();
  await expect(dialog().locator('.error')).toHaveText('Mot de passe incorrect.');
  await dialog().getByLabel('Mot de passe').fill(THIRD);
  await confirm.click();
  await expect(page).toHaveURL('/');
  await signIn(NEW_EMAIL, THIRD);
  await expect(error()).toHaveText('Adresse ou mot de passe incorrect.');
});

test('après connexion, seule une page de l’application peut être demandée', async () => {
  await open(page, '/connexion?suite=https://pirate.example');
  await page.getByLabel('Adresse e-mail').fill('camille.durand@example.com');
  await page.locator('input[name=password]').fill('Camille-mot-de-passe-1');
  await button('Se connecter').click();
  await expect(page).toHaveURL('/tableau-de-bord');
});

test('les confirmations par mot de passe sont bloquées après cinq erreurs', async ({ browser }) => {
  const context = await browser.newContext({ storageState: '.local/auth/camille.json' });
  const target = await context.newPage();
  await open(target, '/profil#securite');
  await target.getByRole('switch', { name: /Double authentification/ }).click();
  const box = target.getByRole('dialog');
  for (let i = 1; i <= 6; i++) {
    await box.getByLabel('Mot de passe').fill(`erreur-numero-${i}`);
    await box.getByRole('button', { name: 'Continuer' }).click();
    await expect(box.locator('.error')).toHaveText(i <= 5 ? 'Mot de passe incorrect.' : 'Trop d’essais. Réessayez dans un quart d’heure.');
  }
  await context.close();
});
