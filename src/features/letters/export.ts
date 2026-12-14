import 'server-only';
import { CvError } from '@/features/cv/store';
import { allow } from '@/server/auth/throttle';
import { getSession } from '@/server/auth/session';
import { getLetter, type LetterDoc } from './store';

/* Connecté, propriétaire de la lettre, et pas plus de 20 exports par minute (compteur commun aux CV). */
export async function exportableLetter(id: string): Promise<LetterDoc | Response> {
  const session = await getSession();
  if (!session) return new Response('Connexion requise.', { status: 401 });
  if (!(await allow('export', session.user.id, 20, 60_000))) return new Response('Trop d’exports. Patientez une minute.', { status: 429 });
  try { return await getLetter(session.user.id, id); }
  catch (error) {
    if (error instanceof CvError) return new Response('Lettre introuvable.', { status: 404 });
    throw error;
  }
}
