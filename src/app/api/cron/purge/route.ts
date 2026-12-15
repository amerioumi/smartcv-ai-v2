/* Purge des données expirées (sessions, codes, compteurs) : appelée chaque jour par le planificateur quand l'hébergeur ne garde pas de processus actif. */
import { cronDenied } from '@/server/cron';
import { purgeExpired } from '@/server/purge';

export const maxDuration = 60;

async function handle(request: Request) {
  const denied = cronDenied(request);
  if (denied) return denied;
  await purgeExpired();
  return Response.json({ purge: 'ok' });
}

export const GET = handle;
export const POST = handle;
