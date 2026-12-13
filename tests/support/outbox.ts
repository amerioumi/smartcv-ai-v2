import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';

export const MAIL_DIR = path.resolve('.local/mail-test');

type Mail = { to: string; subject: string; text: string };

export function mails(to: string): Mail[] {
  let names: string[];
  try { names = readdirSync(MAIL_DIR); } catch { return []; }
  return names.sort().map((n) => { try { return JSON.parse(readFileSync(path.join(MAIL_DIR, n), 'utf8')) as Mail; } catch { return null; } }).filter((m): m is Mail => m?.to === to);
}

/* Les e-mails partent après la réponse : on attend leur arrivée. `skip` ignore ceux déjà lus. */
export async function waitForMail(to: string, subject: RegExp, skip = 0): Promise<Mail> {
  for (let i = 0; i < 100; i++) {
    const found = mails(to).filter((m) => subject.test(m.subject));
    if (found.length > skip) return found[found.length - 1]!;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`Aucun e-mail « ${subject.source} » pour ${to}`);
}

export const codeIn = (mail: Mail) => mail.text.match(/\b\d{6}\b/)![0];
