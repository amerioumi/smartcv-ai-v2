/* reference : capture les maquettes validées.
   stability : recompare les maquettes à leurs captures (la mesure est-elle fiable ?).
   check     : compare l'application aux captures. */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const mode = process.argv[2];
if (!['reference', 'stability', 'check'].includes(mode)) {
  console.error('Usage : node scripts/visual.mjs reference | stability | check');
  process.exit(1);
}
const args = [fileURLToPath(new URL('../node_modules/@playwright/test/cli.js', import.meta.url)), 'test', '--project=visual'];
if (mode === 'reference') args.push('--update-snapshots=all');
const result = spawnSync(process.execPath, [...args, ...process.argv.slice(3)], {
  stdio: 'inherit',
  env: { ...process.env, VISUAL_SOURCE: mode === 'check' ? 'app' : 'mockups' },
});
process.exit(result.status ?? 1);
