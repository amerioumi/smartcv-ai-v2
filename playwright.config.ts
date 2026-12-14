import { defineConfig } from '@playwright/test';
import { MAIL_DIR } from './tests/support/outbox';

try { process.loadEnvFile(); } catch { /* variables déjà fournies par l'environnement */ }

const PORT = 3100;
const againstMockups = process.env.VISUAL_SOURCE === 'mockups';

/* La maquette comparée à elle-même différait d'un passage à l'autre : la carte graphique et le découpage
   du dessin faisaient varier le lissage du texte. Ces réglages valent pour les références comme pour
   l'application ; le seuil de comparaison, lui, ne change pas. */
const STABLE_RENDERING = [
  '--disable-gpu',
  '--disable-lcd-antialiasing',
  '--disable-font-subpixel-positioning',
  '--run-all-compositor-stages-before-draw',
  '--in-process-gpu',
];

export default defineConfig({
  testDir: './tests',
  /* Crée le compte d'exemple « Camille Durand », dont la session sert aux pages privées. */
  globalSetup: './tests/support/setup.ts',
  snapshotPathTemplate: 'tests/visual/__references__/{arg}{ext}',
  /* Un seul navigateur à la fois : la machine de développement manque de mémoire en parallèle. */
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  /* Seuil par pixel serré : avec la valeur par défaut (0,2), un verre nettement plus opaque passait inaperçu. */
  expect: { toHaveScreenshot: { animations: 'disabled', caret: 'hide', threshold: 0.02, maxDiffPixelRatio: 0.001 } },
  /* Edge est déjà installé : aucun navigateur à télécharger. */
  use: { channel: 'msedge', baseURL: `http://localhost:${PORT}`, locale: 'fr-FR', timezoneId: 'Europe/Paris' },
  projects: [
    { name: 'e2e', testMatch: 'e2e/**/*.spec.ts' },
    { name: 'visual', testMatch: 'visual/**/*.spec.ts', use: { launchOptions: { args: STABLE_RENDERING } } },
    /* Écrans validés qui n'ont pas de maquette fidèle : références versionnées, mêmes seuils. */
    { name: 'approved', testMatch: 'approved/**/*.spec.ts', snapshotPathTemplate: 'tests/approved/__screens__/{arg}{ext}', use: { launchOptions: { args: STABLE_RENDERING } } },
  ],
  webServer: againstMockups
    ? undefined
    : {
        command: `npm run start -- -p ${PORT}`,
        url: `http://localhost:${PORT}`, reuseExistingServer: false, timeout: 60_000,
        /* Toujours la base de test, des e-mails locaux, et pas de limitation : elle est testée à part. */
        env: { APP_URL: `http://localhost:${PORT}`, DATABASE_URL: process.env.TEST_DATABASE_URL!, EMAIL_TRANSPORT: 'outbox', MAIL_DIR, AUTH_RATE_LIMIT: 'off', AI_PROVIDER: 'mock', AI_ALLOW_PAID_CALLS: 'false', ANTHROPIC_API_KEY: '' },
      },
});
