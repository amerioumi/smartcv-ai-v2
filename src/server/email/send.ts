import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { getEnv } from '@/server/env';

export type Mail = { to: string; subject: string; text: string };
export type StoredMail = Mail & { date: string };

const directory = () => path.resolve(/* turbopackIgnore: true */ process.cwd(), getEnv().MAIL_DIR);

export async function sendMail(mail: Mail): Promise<void> {
  const env = getEnv();
  if (env.EMAIL_TRANSPORT === 'smtp') {
    await nodemailer.createTransport(env.SMTP_URL!).sendMail({ from: env.EMAIL_FROM, ...mail });
    return;
  }
  /* Développement : l'e-mail est écrit dans un dossier local, consultable à /dev/boite-mail. */
  const date = new Date().toISOString();
  await mkdir(directory(), { recursive: true });
  await writeFile(path.join(directory(), `${date.replace(/[:.]/g, '-')}-${randomUUID().slice(0, 8)}.json`), JSON.stringify({ ...mail, date }), { mode: 0o600 });
}

export async function readOutbox(limit = 30): Promise<StoredMail[]> {
  const names = await readdir(directory()).catch(() => []);
  const latest = names.filter((n) => n.endsWith('.json')).sort().reverse().slice(0, limit);
  return Promise.all(latest.map(async (n) => JSON.parse(await readFile(path.join(directory(), n), 'utf8')) as StoredMail));
}
