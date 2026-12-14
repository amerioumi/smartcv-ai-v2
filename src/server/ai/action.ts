/* Habillage commun des actions qui demandent quelque chose à l'IA : session, débit, messages d'erreur. */
import 'server-only';
import type { AiMeta, AiResult } from '@/features/ai/types';
import { CvError } from '@/features/cv/store';
import { allow } from '@/server/auth/throttle';
import { getSession } from '@/server/auth/session';
import { AI_ERRORS, AiError } from './errors';

const CV_ERRORS: Record<CvError['code'], string> = {
  INVALID: 'Une valeur est trop longue ou non reconnue.',
  LIMIT: 'Vous avez atteint le nombre maximal d’éléments enregistrés. Supprimez-en pour continuer.',
  NOT_FOUND: 'Cet élément n’existe plus.',
  CONFLICT: 'Cet élément a été modifié ailleurs.',
};

export async function aiAction<T>(work: (userId: string) => Promise<{ data: T; meta: AiMeta }>): Promise<AiResult<T>> {
  const failed = (code: string, error: string) => ({ ok: false as const, code, error });
  const session = await getSession();
  if (!session) return failed('EXPIRED', 'Votre session a expiré. Reconnectez-vous.');
  if (!(await allow('ai', session.user.id, 20, 60_000))) return failed('BUSY', 'Trop de demandes d’un coup. Patientez une minute.');
  try {
    return { ok: true, ...(await work(session.user.id)) };
  } catch (error) {
    if (error instanceof AiError) return failed(error.code, AI_ERRORS[error.code]);
    if (error instanceof CvError) return failed(error.code, CV_ERRORS[error.code]);
    console.error('IA :', error instanceof Error ? error.message : error);
    return failed('UNKNOWN', 'L’opération a échoué. Réessayez dans un instant.');
  }
}
