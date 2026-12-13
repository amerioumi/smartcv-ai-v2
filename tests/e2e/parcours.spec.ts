/* Les interactions des maquettes, rejouées dans l'application. */
import { expect, test, type Page } from '@playwright/test';
import { CAMILLE } from '../support/users';

test.use({ storageState: CAMILLE.state });

/* On attend que la page réponde aux clics : React doit avoir pris la main. */
async function open(page: Page, route: string) {
  await page.goto(route);
  await page.waitForFunction(() => Object.keys(document.querySelector('button') ?? {}).some((k) => k.startsWith('__react')));
}
const toast = (page: Page) => page.locator('.toast');
const button = (page: Page, name: string | RegExp) => page.getByRole('button', { name, exact: typeof name === 'string' });

test('navigation : la barre latérale et la feuille « plus » sur mobile', async ({ page }) => {
  await open(page, '/tableau-de-bord');
  await page.getByRole('navigation', { name: 'Navigation principale' }).getByRole('link', { name: 'Documents' }).click();
  await expect(page).toHaveURL('/documents');
  await page.setViewportSize({ width: 390, height: 844 });
  await button(page, 'Plus de pages').click();
  await page.getByRole('dialog').getByRole('link', { name: 'Candidatures' }).click();
  await expect(page).toHaveURL('/candidatures');
});

test('créateur : la saisie se reporte sur le CV', async ({ page }) => {
  await open(page, '/createur?modele=filet');
  await expect(page.locator('.pane-preview .cv')).toHaveClass(/v-filet/);
});

test('documents : importer, filtrer, supprimer', async ({ page }) => {
  await open(page, '/documents');
  await button(page, 'Essayer avec un exemple').click();
  await button(page, 'Importer').click();
  await expect(page.locator('.doc')).toHaveCount(5);
  await button(page, 'Lettres').click();
  await expect(page.locator('.doc')).toHaveCount(1);
  await button(page, 'Supprimer').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Supprimer' }).click();
  await expect(page.getByText('Aucun document ne correspond.')).toBeVisible();
});

test('analyse ATS : les corrections font monter le score', async ({ page }) => {
  await open(page, '/analyse-ats');
  const score = page.locator('.ring-label b');
  await expect(score).toHaveText('72');
  while (await button(page, 'Corriger').count()) await button(page, 'Corriger').first().click();
  await expect(score).toHaveText('92');
  await expect(page.getByText('Très lisible')).toBeVisible();
});

test('adaptation : accepter les reformulations', async ({ page }) => {
  await open(page, '/adaptation');
  const score = page.locator('.ring-label b');
  await expect(score).toHaveText('65');
  while (await button(page, 'Accepter').count()) await button(page, 'Accepter').first().click();
  await expect(score).toHaveText('88');
});

test('lettres : le destinataire saisi apparaît dans la lettre', async ({ page }) => {
  await open(page, '/lettres');
  await page.getByLabel('Destinataire').fill('Madame Martin');
  await button(page, 'Générer la lettre').click();
  await expect(page.locator('.sheet')).toContainText('Madame Martin,');
  await expect(page.locator('.sheet')).toContainText('Camille Durand');
});

test('candidatures : déplacer au menu, à la souris, puis ajouter', async ({ page }) => {
  await open(page, '/candidatures');
  const lane = (name: string) => page.getByRole('region', { name, exact: true });
  await page.getByLabel('Étape de Atelier Sillage').selectOption('1');
  await expect(toast(page)).toHaveText('Atelier Sillage → Envoyée');
  await lane('Envoyée').locator('.job', { hasText: 'Nova Santé' }).dragTo(lane('Offre'));
  await expect(lane('Offre').locator('.job')).toHaveCount(2);
  await button(page, 'Ajouter').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByLabel('Entreprise').fill('Essai SA');
  await dialog.getByLabel('Poste').fill('Designer');
  await dialog.getByRole('button', { name: 'Ajouter' }).click();
  await expect(lane('À envoyer').getByText('Essai SA')).toBeVisible();
});

test('entretiens : un retour sur la réponse', async ({ page }) => {
  await open(page, '/entretiens');
  await page.getByLabel('Votre réponse').fill('Trop court');
  await button(page, 'Obtenir un retour').click();
  await expect(page.locator('.error')).toHaveText('Écrivez au moins une phrase complète.');
  await page.getByLabel('Votre réponse').fill('Je dirige des refontes depuis 5 ans, avec un résultat mesuré à chaque fois.');
  await button(page, 'Obtenir un retour').click();
  await expect(page.getByText('3 critère(s) sur 4')).toBeVisible();
  await expect(page.locator('.ring-label b')).toHaveText('25 %');
});

test('modèles : filtrer, prévisualiser et utiliser', async ({ page }) => {
  await open(page, '/modeles');
  await button(page, 'Modernes').click();
  await expect(page.locator('.tpl')).toHaveCount(3);
  await button(page, 'Aperçu').first().click();
  await page.getByRole('dialog').getByRole('link', { name: 'Utiliser ce modèle' }).click();
  await expect(page).toHaveURL(/\/createur\?modele=lateral/);
});

test('tarifs : facturation annuelle, sans paiement', async ({ page }) => {
  await open(page, '/tarifs');
  await button(page, /Annuel/).click();
  await expect(page.locator('.price').nth(1)).toContainText('120 €');
  await button(page, 'Choisir Pro').click();
  await expect(page.getByRole('dialog')).toContainText('aucune carte n’est demandée');
});

test('consentement IA : impossible d’accepter sans cocher', async ({ page }) => {
  await open(page, '/ecrans');
  await button(page, 'Consentement IA').click();
  const accept = page.getByRole('dialog').getByRole('button', { name: 'Accepter' });
  await expect(accept).toBeDisabled();
  await page.getByRole('dialog').getByRole('checkbox').check();
  await expect(accept).toBeEnabled();
});
