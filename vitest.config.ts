import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

try { process.loadEnvFile(); } catch { /* variables déjà fournies par l'environnement */ }

const path = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: { alias: { '@': path('./src'), 'server-only': path('./tests/stubs/server-only.ts') } },
  test: { include: ['tests/unit/**/*.test.ts', 'tests/integration/**/*.test.ts'], maxWorkers: 1, fileParallelism: false },
});
