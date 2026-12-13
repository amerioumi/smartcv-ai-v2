import 'server-only';
import { allow } from '@/server/auth/throttle';
import { getSession } from '@/server/auth/session';
import { CvError, getCv, type CvDoc } from './store';

/* Contrôles communs aux deux exports : connecté, propriétaire du CV, et pas plus de 20 exports par minute. */
export async function exportable(id: string): Promise<CvDoc | Response> {
  const session = await getSession();
  if (!session) return new Response('Connexion requise.', { status: 401 });
  if (!(await allow('export', session.user.id, 20, 60_000))) return new Response('Trop d’exports. Patientez une minute.', { status: 429 });
  try { return await getCv(session.user.id, id); }
  catch (error) {
    if (error instanceof CvError) return new Response('CV introuvable.', { status: 404 });
    throw error;
  }
}
