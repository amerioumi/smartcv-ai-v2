/* npm run ai:compare                  estimation seule, rien n'est envoyé
   npm run ai:compare -- rehearse      déroulé complet avec le simulateur, gratuit
   npm run ai:compare -- check         vérifie la clé et les modèles (liste, sans génération)
   npm run ai:compare -- run --confirm appels réels, FACTURÉS, dans la limite de AI_TOTAL_CAP_USD */
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const [mode = 'plan', flag] = process.argv.slice(2);
if (!['plan', 'rehearse', 'check', 'run'].includes(mode)) {
  console.error('Usage : npm run ai:compare -- plan | rehearse | check | run --confirm');
  process.exit(1);
}
if (mode === 'run' && flag !== '--confirm') {
  console.error('Ces appels sont facturés. Pour les lancer : npm run ai:compare -- run --confirm');
  process.exit(1);
}
const file = mode === 'check' ? 'bench/check-key.test.ts' : 'bench/compare.test.ts';
const env = { ...process.env, BENCH_MODE: mode };
/* Hors « run », le simulateur est imposé, quelle que soit la configuration de la machine. */
if (mode === 'plan' || mode === 'rehearse') Object.assign(env, { AI_PROVIDER: 'mock', AI_ALLOW_PAID_CALLS: 'false' });
const vitest = fileURLToPath(new URL('../node_modules/vitest/vitest.mjs', import.meta.url));
process.exit(spawnSync(process.execPath, [vitest, 'run', '--config', 'vitest.bench.config.ts', file], { stdio: 'inherit', env }).status ?? 1);
