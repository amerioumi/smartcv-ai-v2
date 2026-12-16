/* Incident du 16 décembre 2026 : « /api/analyses » importait le moteur PDF et le lecteur de fichiers sans que Vercel joigne leurs fichiers
   à la fonction. Rien ne le montrait en local. Ce test impose que toute route qui en dépend soit déclarée dans le traçage. */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const root = path.resolve(__dirname, '../..');
const config = readFileSync(path.join(root, 'next.config.ts'), 'utf8');
const includes = /outputFileTracingIncludes:\s*\{([^}]*(?:\[[^\]]*\][^}]*)*)\}/.exec(config)?.[1] ?? '';
const declared = [...includes.matchAll(/'(\/api\/[^']+)'\s*:/g)].map((m) => m[1]!);

function routes(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const file = path.join(dir, name);
    return statSync(file).isDirectory() ? routes(file) : name === 'route.ts' ? [file] : [];
  });
}
const toPattern = (file: string) => '/' + path.relative(path.join(root, 'src/app'), path.dirname(file)).split(path.sep).map((s) => (/^\[.+\]$/.test(s) ? '*' : s)).join('/');
/* Ce que Vercel ne peut pas deviner : un navigateur lancé par Playwright et un script lancé dans un processus à part. */
const NEEDS_FILES = /@\/server\/pdf['"]|@\/server\/extract['"]/;

describe('fichiers joints aux fonctions de l’hébergeur', () => {
  const needing = routes(path.join(root, 'src/app/api')).filter((f) => NEEDS_FILES.test(readFileSync(f, 'utf8')));
  it('trouve les routes concernées', () => {
    expect(needing.length).toBeGreaterThanOrEqual(4);
  });
  it.each(needing.map((f) => [toPattern(f), f]))('%s est déclarée dans outputFileTracingIncludes', (pattern) => {
    expect(declared).toContain(pattern);
  });
  it('les routes qui lisent un fichier envoyé reçoivent le lecteur complet', () => {
    expect(includes).toMatch(/'\/api\/analyses':\s*\[\.\.\.extractor/);
    expect(includes).toMatch(/'\/api\/import':\s*extractor/);
  });
  it('les routes lentes déclarent une durée maximale', () => {
    for (const file of needing) expect(readFileSync(file, 'utf8'), file).toMatch(/export const maxDuration = \d+/);
  });
});
