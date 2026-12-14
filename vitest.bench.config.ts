/* Le protocole comparatif et la vérification de clé, à part des tests : eux seuls peuvent toucher l'API réelle. */
import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

try { process.loadEnvFile(); } catch { /* variables déjà fournies par l'environnement */ }

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: { alias: { '@': path('./src'), 'server-only': path('./tests/stubs/server-only.ts') } },
  test: { include: ['bench/**/*.test.ts'], maxWorkers: 1, fileParallelism: false, disableConsoleIntercept: true },
});
