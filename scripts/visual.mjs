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
const run = (extra) => spawnSync(process.execPath, [...args, ...extra, ...process.argv.slice(3)], {
  stdio: 'inherit',
  env: { ...process.env, VISUAL_SOURCE: mode === 'check' ? 'app' : 'mockups' },
}).status ?? 1;

/* Le lissage du texte par la carte graphique varie parfois d'un passage à l'autre, maquettes comprises.
   On ne desserre pas le seuil : seules les captures en échec sont reprises. Un écart réel échoue à chaque fois. */
let status = run([]);
for (let retry = 1; status && mode !== 'reference' && retry <= 3; retry++) {
  console.log(`\nReprise ${retry} sur 3 des captures en échec.`);
  status = run(['--last-failed']);
}
process.exit(status);
