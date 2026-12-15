/* Accès des tâches planifiées (Vercel Cron, cron système) : jeton secret en en-tête Authorization, comparaison à temps constant.
   Vercel envoie « Authorization: Bearer <CRON_SECRET> » en GET quand la variable CRON_SECRET existe. Sans secret, les routes n'existent pas. */
import 'server-only';
import { timingSafeEqual } from 'node:crypto';
import { getEnv } from '@/server/env';

export function cronDenied(request: Request): Response | null {
  const secret = getEnv().CRON_SECRET;
  if (!secret) return new Response('Introuvable.', { status: 404 });
  const given = Buffer.from((request.headers.get('authorization') ?? '').replace(/^Bearer /, ''));
  const expected = Buffer.from(secret);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return new Response('Accès refusé.', { status: 401 });
  return null;
}
