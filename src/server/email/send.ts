import 'server-only';
import { randomUUID } from 'node:crypto';
import { mkdir, readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import nodemailer from 'nodemailer';
import { getEnv, isLocalUrl } from '@/server/env';

export type Mail = { to: string; subject: string; text: string; headers?: Record<string, string> };
export type StoredMail = Mail & { date: string };

const directory = () => path.resolve(/* turbopackIgnore: true */ process.cwd(), getEnv().MAIL_DIR);

/* smtp://utilisateur:mot-de-passe@hôte:587 (STARTTLS exigé hors machine locale) ou smtps://… (TLS direct, port 465). */
export function transport(url: string) {
  const u = new URL(url);
  const secure = u.protocol === 'smtps:';
  return nodemailer.createTransport({
    host: u.hostname, port: Number(u.port) || (secure ? 465 : 587), secure,
    requireTLS: !secure && !isLocalUrl(`http://${u.hostname}`),
    auth: u.username ? { user: decodeURIComponent(u.username), pass: decodeURIComponent(u.password) } : undefined,
    connectionTimeout: 10_000, greetingTimeout: 10_000, socketTimeout: 20_000,
  });
}

export async function sendMail(mail: Mail): Promise<void> {
  const env = getEnv();
  if (env.EMAIL_TRANSPORT === 'smtp') {
    /* Délais courts : un service de messagerie qui ne répond pas ne doit pas bloquer une inscription. */
    await transport(env.SMTP_URL!).sendMail({ from: env.EMAIL_FROM, replyTo: env.EMAIL_REPLY_TO, ...mail });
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
