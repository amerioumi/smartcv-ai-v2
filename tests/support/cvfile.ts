/* Fichiers d'exemple fabriqués pour les tests d'import : aucun CV de personne réelle. */
import { chromium } from '@playwright/test';

/* Un PDF produit par un navigateur à partir d'une page quelconque, comme le ferait un autre outil. */
export async function pdfFrom(html: string): Promise<Buffer> {
  const browser = await chromium.launch({ channel: 'msedge' });
  try {
    const page = await browser.newPage();
    await page.setContent(`<!doctype html><meta charset="utf-8"><body style="font:11pt Arial;margin:40px">${html}</body>`);
    return await page.pdf({ format: 'A4' });
  } finally {
    await browser.close();
  }
}

/* Disposition courante, différente de la nôtre : dates en tête, puces, rubriques en anglais ou en français. */
export const OTHER_LAYOUT = `
  <h1>Nadia Benali</h1><h3>Comptable confirmée</h3>
  <p>nadia.benali@example.org | +33 6 12 34 56 78 | 31000 Toulouse</p>
  <h2>À propos</h2><p>Comptable depuis huit ans, habituée aux clôtures mensuelles et à la relation avec les auditeurs.</p>
  <h2>Expérience professionnelle</h2>
  <p>Comptable générale — Cabinet Ariège Conseil (03/2019 – aujourd’hui)</p>
  <ul><li>Clôture mensuelle de 12 dossiers</li><li>Préparation des déclarations de TVA</li></ul>
  <p>Aide-comptable — Transports Garonne (2016 - 2019)</p>
  <ul><li>Saisie des factures fournisseurs</li></ul>
  <h2>Formation</h2><p>DCG, Lycée Ozenne (2016)</p>
  <h2>Compétences</h2><p>Sage 100, Excel, Fiscalité, Consolidation</p>
  <h2>Langues</h2><p>Arabe courant, anglais professionnel</p>`;
