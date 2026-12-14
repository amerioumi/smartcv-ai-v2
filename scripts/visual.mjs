/* reference : capture les maquettes validées.
   stability : recompare les maquettes à leurs captures (la mesure est-elle fiable ?).
   check     : compare l'application aux captures, et aux références validées de tests/approved.
   approve   : refait ces références validées, après un changement de présentation accepté.
   Aucune reprise automatique : le rendu est déterministe (voir playwright.config.ts),
   tout échec est donc à examiner. */
import { spawnSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const mode = process.argv[2];
if (!['reference', 'stability', 'check', 'approve'].includes(mode)) {
  console.error('Usage : node scripts/visual.mjs reference | stability | check | approve');
  process.exit(1);
}
const args = [fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url)), 'test', `--project=${mode === 'approve' ? 'approved' : 'visual'}`];
if (mode === 'check') args.push('--project=approved');
if (mode === 'approve') args.push('--update-snapshots=all');
if (mode === 'reference') {
  args.push('--update-snapshots=all');
  /* Des références complètes refont aussi le témoin de rendu. */
  if (process.argv.length === 3) rmSync(new URL('../tests/visual/__references__/temoin.png', import.meta.url), { force: true });
}
process.exit(spawnSync(process.execPath, [...args, ...process.argv.slice(3)], {
  stdio: 'inherit',
  env: { ...process.env, VISUAL_SOURCE: mode === 'reference' || mode === 'stability' ? 'mockups' : 'app' },
}).status ?? 1);
