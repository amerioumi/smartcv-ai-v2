import { defineConfig } from '@playwright/test';

const PORT = 3100;
const againstMockups = process.env.VISUAL_SOURCE === 'mockups';

export default defineConfig({
  testDir: './tests',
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
    { name: 'visual', testMatch: 'visual/**/*.spec.ts' },
  ],
  webServer: againstMockups
    ? undefined
    : { command: `npm run start -- -p ${PORT}`, url: `http://localhost:${PORT}`, reuseExistingServer: false, timeout: 60_000 },
});
