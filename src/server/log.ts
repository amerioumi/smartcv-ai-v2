/* Journalisation : une ligne JSON par événement, sans donnée personnelle ni secret.
   Le texte d'une erreur peut citer une valeur (adresse, jeton, clé) : elle est masquée avant d'être écrite. */
import 'server-only';

const MASKS: [RegExp, string][] = [
  [/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, '[e-mail]'],
  [/\bsk-[\w-]{8,}/gi, '[clé]'],
  [/\b(?:bearer|token|secret|password|mot de passe|cookie|authorization)\b\s*[:=]?\s*\S+/gi, '[secret]'],
  [/\b[\w-]{24,}\.[\w-]{10,}\.[\w-]{10,}\b/g, '[jeton]'],
  [/\b[A-Za-z0-9_-]{32,}\b/g, '[secret]'],
  [/(?:postgres(?:ql)?|https?|smtps?):\/\/[^\s'"]+/gi, '[adresse]'],
  [/\b(?:\+?\d[\s.-]?){8,}\b/g, '[nombre]'],
];

export function scrub(text: string): string {
  return MASKS.reduce((value, [pattern, mask]) => value.replace(pattern, mask), text).slice(0, 300);
}

type Level = 'info' | 'warn' | 'error';

function write(level: Level, scope: string, detail?: unknown) {
  const message = detail instanceof Error ? detail.message : typeof detail === 'string' ? detail : detail === undefined ? '' : 'erreur';
  const code = detail instanceof Error && 'code' in detail && typeof detail.code === 'string' ? detail.code.slice(0, 40) : undefined;
  const line = JSON.stringify({ time: new Date().toISOString(), level, scope: scope.slice(0, 40), ...(message ? { message: scrub(message) } : {}), ...(code ? { code } : {}), ...(detail instanceof Error ? { type: detail.name } : {}) });
  (level === 'error' ? console.error : level === 'warn' ? console.warn : console.info)(line);
}

export const logError = (scope: string, error?: unknown) => write('error', scope, error);
export const logWarn = (scope: string, detail?: unknown) => write('warn', scope, detail);
export const logInfo = (scope: string, detail?: unknown) => write('info', scope, detail);
