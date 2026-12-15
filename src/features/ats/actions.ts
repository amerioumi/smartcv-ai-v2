'use server';

/* Actions sur l'historique : chacune vérifie la session et n'agit que sur le compte connecté. */
import { actionAllowed, TOO_MANY_ACTIONS } from '@/server/auth/throttle';
import { getSession } from '@/server/auth/session';
import type { Result } from '@/features/account/actions';
import { CvError } from '@/features/cv/store';
import * as store from './store';
import { logError } from '@/server/log';

async function run<T>(work: (userId: string) => Promise<T>): Promise<Result<T>> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'Votre session a expiré. Reconnectez-vous.' };
  if (!(await actionAllowed(session.user.id))) return { ok: false, error: TOO_MANY_ACTIONS };
  try {
    return { ok: true, data: await work(session.user.id) };
  } catch (error) {
    if (error instanceof CvError) return { ok: false, error: 'Cette analyse n’existe plus.' };
    logError('Analyse', error);
    return { ok: false, error: 'L’opération a échoué. Réessayez dans un instant.' };
  }
}

export async function loadAnalysis(id: string) { return run((userId) => store.getAnalysis(userId, id)); }
export async function removeAnalysis(id: string) { return run((userId) => store.deleteAnalysis(userId, id)); }
export async function ignoreTerms(id: string, ignored: string[]) { return run((userId) => store.ignoreTerms(userId, id, ignored)); }
