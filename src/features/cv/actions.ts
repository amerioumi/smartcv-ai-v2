'use server';

/* Actions sur les CV : chacune vérifie la session et n'agit que sur le compte connecté. */
import { actionAllowed, TOO_MANY_ACTIONS } from '@/server/auth/throttle';
import { getSession } from '@/server/auth/session';
import type { Result } from '@/features/account/actions';
import { getAccount } from '@/features/account/data';
import * as store from './store';
import { logError } from '@/server/log';

const MESSAGES: Record<store.CvError['code'], string> = {
  NOT_FOUND: 'Ce CV n’existe plus.',
  CONFLICT: 'Ce CV a été modifié ailleurs.',
  INVALID: 'Une valeur est trop longue ou non reconnue.',
  LIMIT: 'Vous avez atteint le nombre maximal de CV. Supprimez-en un pour continuer.',
};

async function run<T>(work: (userId: string, email: string) => Promise<T>): Promise<Result<T> & { code?: string }> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'Votre session a expiré. Reconnectez-vous.', code: 'EXPIRED' };
  if (!(await actionAllowed(session.user.id))) return { ok: false, error: TOO_MANY_ACTIONS, code: 'BUSY' };
  try {
    return { ok: true, data: await work(session.user.id, session.user.email) };
  } catch (error) {
    if (error instanceof store.CvError) return { ok: false, error: MESSAGES[error.code], code: error.code };
    logError('CV', error);
    return { ok: false, error: 'L’opération a échoué. Réessayez dans un instant.' };
  }
}

export async function createCv(input: { model?: string; accent?: string } = {}) {
  return run(async (userId, email) => {
    const me = await getAccount(userId);
    const prefill = { name: `${me.firstName} ${me.lastName}`.trim(), title: me.jobTitle, email, phone: me.phone, city: me.city };
    return store.createCv(userId, { model: input.model, accent: input.accent }, prefill);
  });
}
export async function createImportedCv(input: { name: string; content: unknown }) {
  return run((userId) => store.createCv(userId, { name: input.name, content: input.content }));
}
export async function saveCv(input: store.SaveInput) { return run((userId) => store.saveCv(userId, input)); }
export async function loadCv(id: string) { return run((userId) => store.getCv(userId, id)); }
export async function renameCv(id: string, name: string) { return run((userId) => store.renameCv(userId, id, name)); }
export async function duplicateCv(id: string) { return run((userId) => store.duplicateCv(userId, id)); }
export async function deleteCv(id: string) { return run((userId) => store.deleteCv(userId, id)); }
export async function listVersions(id: string) { return run((userId) => store.listVersions(userId, id)); }
export async function restoreVersion(id: string, versionId: number) { return run((userId) => store.restoreVersion(userId, id, versionId)); }
