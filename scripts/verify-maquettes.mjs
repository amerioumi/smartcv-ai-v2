/* Vérifie que les maquettes validées sont restées identiques, à l'octet près. */
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../design-preview', import.meta.url));
const manifest = new Map(
  readFileSync(new URL('../docs/maquettes-SHA256.txt', import.meta.url), 'utf8')
    .split('\n').filter(Boolean)
    .map((line) => [line.slice(66).replace(/^\.\//, ''), line.slice(0, 64)]),
);
const files = readdirSync(root, { recursive: true, withFileTypes: true })
  .filter((e) => e.isFile())
  .map((e) => relative(root, join(e.parentPath, e.name)).replaceAll('\\', '/'));

const problems = [];
for (const file of files) {
  const expected = manifest.get(file);
  if (!expected) problems.push(`ajouté : ${file}`);
  else if (createHash('sha256').update(readFileSync(join(root, file))).digest('hex') !== expected) problems.push(`modifié : ${file}`);
}
for (const file of manifest.keys()) if (!files.includes(file)) problems.push(`supprimé : ${file}`);

if (problems.length) {
  console.error(`Maquettes altérées :\n  ${problems.join('\n  ')}`);
  process.exit(1);
}
console.log(`Maquettes intactes (${manifest.size} fichiers).`);
