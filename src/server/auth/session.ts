import 'server-only';
import { headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';
import { getAuth } from './auth';

/* Lecture de la session, vérifiée en base, une seule fois par requête. */
export const getSession = cache(async () => getAuth().api.getSession({ headers: await headers() }));

/* À appeler dans chaque page, action et route privée : c'est ici que l'accès est réellement contrôlé. */
export async function requireUser(from?: string) {
  const session = await getSession();
  if (!session) redirect(from ? `/connexion?suite=${encodeURIComponent(from)}` : '/connexion');
  return session;
}
