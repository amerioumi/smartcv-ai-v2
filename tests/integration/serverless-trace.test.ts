/* Hébergement serverless : la lecture des CV importés (PDF, Word, reconnaissance de caractères) doit fonctionner avec les SEULS fichiers
   que le build joint à la fonction « /api/import ». On copie ces fichiers dans un dossier vide et on y lance le lecteur.
   Nécessite un build récent (npm run build) ; sans build, le test est ignoré. */
import { spawnSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { cvToDocx } from '../../src/server/docx';
import { demoCv } from '../../src/features/demo/data';
import { OTHER_LAYOUT, scannedPdf } from '../support/cvfile';

const root = process.cwd();
const nft = path.join(root, '.next/server/app/api/import/route.js.nft.json');
const copy = path.join(root, '.local/trace-copy');

function read(file: Buffer, ...flags: string[]) {
  const run = spawnSync(process.execPath, ['--max-old-space-size=256', 'scripts/extract.mjs', ...flags], { cwd: copy, input: file, env: { NODE_ENV: 'production', ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}) }, timeout: 90_000, maxBuffer: 8 * 1024 * 1024 });
  expect(run.status, String(run.stderr).slice(0, 300)).toBe(0);
  return JSON.parse(run.stdout.toString('utf8')) as { lines: unknown[]; ocr?: boolean; error?: string };
}

describe.skipIf(!existsSync(nft))('lecteur de fichiers avec les seuls fichiers joints à la fonction', () => {
  it('lit un Word et reconnaît le texte d’un PDF numérisé', async () => {
    rmSync(copy, { recursive: true, force: true });
    const files: string[] = JSON.parse(readFileSync(nft, 'utf8')).files;
    for (const file of files) {
      const from = path.resolve(path.dirname(nft), file);
      if (!from.startsWith(root + path.sep) || from.includes(`${path.sep}.next${path.sep}`)) continue;
      const to = path.join(copy, path.relative(root, from));
      mkdirSync(path.dirname(to), { recursive: true });
      cpSync(from, to, { dereference: true });
    }
    expect(existsSync(path.join(copy, 'scripts/extract.mjs'))).toBe(true);

    const word = read(await cvToDocx(demoCv, 'colonne', '#1f5fd6', 'CV'));
    expect(word.error).toBeUndefined();
    expect(JSON.stringify(word.lines)).toContain(demoCv.name);

    const scanned = read(await scannedPdf(OTHER_LAYOUT), '--ocr');
    expect(scanned.error).toBeUndefined();
    expect(scanned.ocr).toBe(true);
    expect(JSON.stringify(scanned.lines)).toContain('Nadia Benali');
  }, 180_000);
});
