/* Déclenche l'envoi des rappels depuis un planificateur externe (cron système, hébergeur). Désactivé sans CRON_SECRET. */
import { timingSafeEqual } from 'node:crypto';
import { getEnv } from '@/server/env';
import { sendDueReminders } from '@/server/reminders';

export async function POST(request: Request) {
  const secret = getEnv().CRON_SECRET;
  if (!secret) return new Response('Introuvable.', { status: 404 });
  const given = Buffer.from((request.headers.get('authorization') ?? '').replace(/^Bearer /, ''));
  const expected = Buffer.from(secret);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return new Response('Accès refusé.', { status: 401 });
  return Response.json(await sendDueReminders());
}
