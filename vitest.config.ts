import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

try { process.loadEnvFile(); } catch { /* variables déjà fournies par l'environnement */ }

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: { alias: { '@': path('./src'), 'server-only': path('./tests/stubs/server-only.ts') } },
  /* Les essais ne héritent jamais d'une clé ni d'une autorisation de dépense posées sur la machine. */
  test: { env: { AI_PROVIDER: 'mock', AI_ALLOW_PAID_CALLS: 'false', ANTHROPIC_API_KEY: '', AI_TASK_MODELS: '', AI_ALLOW_PREMIUM: 'false', AI_TOTAL_CAP_USD: '1' }, include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'], maxWorkers: 1, fileParallelism: false },
});
