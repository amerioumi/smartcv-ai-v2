/* Lance la lecture d'un fichier importé à l'écart de l'application (voir scripts/extract.mjs). Un seul
   à la fois, avec 256 Mo et 20 secondes au plus (90 pour une reconnaissance de caractères) : un fichier piégé n'atteint ni le serveur ni ses secrets. */
import 'server-only';
import { spawn } from 'node:child_process';
import path from 'node:path';
import { FILE, type Extraction } from '@/features/import/types';
import { logError } from '@/server/log';

export class ExtractError extends Error {
  constructor(public code: 'TOO_BIG' | 'FORMAT' | 'UNREADABLE' | 'ENCRYPTED' | 'TOO_LONG' | 'BUSY') { super(code); }
}

const TIMEOUT = 20_000;
const OCR_TIMEOUT = 90_000;

/* `ocr` : lire aussi les PDF numérisés. `photo` : proposer la photo du fichier. */
export type ExtractOptions = { ocr?: boolean; photo?: boolean };
const MAX_OUTPUT = 4 * 1024 * 1024;
let queue: Promise<unknown> = Promise.resolve();
let waiting = 0;

function run(data: Buffer, options: ExtractOptions): Promise<Extraction> {
  return new Promise((resolve, reject) => {
    const script = path.join(process.cwd(), 'scripts', 'extract.mjs');
    /* Aucune variable de l'application n'est transmise ; Windows a besoin de SystemRoot. */
    const env = { NODE_ENV: 'production' as const, ...(process.env.SystemRoot ? { SystemRoot: process.env.SystemRoot } : {}) };
    const flags = [options.ocr ? '--ocr' : '', options.photo ? '--photo' : ''].filter(Boolean);
    const child = spawn(process.execPath, ['--max-old-space-size=256', script, ...flags], { env, stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true });
    const chunks: Buffer[] = [];
    /* Les erreurs du lecteur (jamais le contenu du fichier) sont journalisées, masquées, pour diagnostiquer un hébergement. */
    let problem = '';
    child.stderr.on('data', (chunk: Buffer) => { if (problem.length < 1500) problem += chunk.toString('utf8'); });
    let size = 0;
    const fail = () => { child.kill('SIGKILL'); reject(new ExtractError('UNREADABLE')); };
    const timer = setTimeout(fail, options.ocr ? OCR_TIMEOUT : TIMEOUT);
    child.stdout.on('data', (chunk: Buffer) => { size += chunk.length; if (size > MAX_OUTPUT) fail(); else chunks.push(chunk); });
    child.on('error', fail);
    child.stdin.on('error', () => {});
    child.on('close', (code) => {
      clearTimeout(timer);
      if (code !== 0) { logError('Lecteur de fichiers', `sortie ${code} : ${problem.split('\n').map((l) => l.trim()).filter(Boolean).slice(0, 12).join(' | ')}`); return reject(new ExtractError('UNREADABLE')); }
      try {
        const result = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        if (result.error) reject(new ExtractError(result.error));
        else resolve(result as Extraction);
      } catch { reject(new ExtractError('UNREADABLE')); }
    });
    child.stdin.end(data);
  });
}

export function extract(data: Buffer, options: ExtractOptions = {}): Promise<Extraction> {
  if (data.length > FILE.maxBytes) return Promise.reject(new ExtractError('TOO_BIG'));
  if (waiting >= 5) return Promise.reject(new ExtractError('BUSY'));
  waiting++;
  const job = queue.then(() => run(data, options)).finally(() => { waiting--; });
  queue = job.catch(() => undefined);
  return job;
}

export const EXTRACT_ERRORS: Record<ExtractError['code'], [number, string]> = {
  TOO_BIG: [413, 'Fichier trop lourd : 5 Mo au maximum.'],
  FORMAT: [415, 'Format non accepté. Choisissez un fichier PDF ou Word (.docx).'],
  UNREADABLE: [422, 'Ce fichier est illisible ou abîmé.'],
  ENCRYPTED: [422, 'Ce fichier est protégé par un mot de passe. Enregistrez-en une copie sans protection.'],
  TOO_LONG: [422, 'Ce fichier dépasse 15 pages : ce n’est probablement pas un CV.'],
  BUSY: [503, 'Trop de fichiers en cours de lecture. Réessayez dans un instant.'],
};
