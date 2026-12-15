'use server';

/* Actions sur les candidatures : session vérifiée, et seuls les objets du compte sont touchés. */
import type { Result } from '@/features/account/actions';
import { CvError } from '@/features/cv/store';
import { getSession } from '@/server/auth/session';
import type { ApplicationInput } from './model';
import * as store from './store';

async function run<T>(work: (userId: string) => Promise<T>): Promise<Result<T>> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'Votre session a expiré. Reconnectez-vous.' };
  try {
    return { ok: true, data: await work(session.user.id) };
  } catch (error) {
    if (error instanceof CvError) {
      return { ok: false, error: error.code === 'INVALID' ? 'Vérifiez les champs : l’entreprise et le poste sont obligatoires, les dates, l’adresse de l’offre et l’e-mail doivent être valides.' : error.code === 'LIMIT' ? 'Vous avez atteint le nombre maximal de candidatures. Supprimez ou archivez-en.' : 'Cette candidature, ce CV ou cette lettre n’existe plus.' };
    }
    console.error('Candidature :', error instanceof Error ? error.message : error);
    return { ok: false, error: 'L’opération a échoué. Réessayez dans un instant.' };
  }
}

export async function createApplication(input: ApplicationInput) { return run((u) => store.createApplication(u, input)); }
export async function updateApplication(id: string, input: ApplicationInput) { return run((u) => store.updateApplication(u, id, input)); }
export async function moveApplication(id: string, status: string) { return run((u) => store.moveApplication(u, id, status)); }
export async function followUpApplication(id: string, nextOn: string) { return run((u) => store.followUp(u, id, nextOn)); }
export async function archiveApplication(id: string, archived: boolean) { return run((u) => store.archiveApplication(u, id, archived)); }
export async function removeApplication(id: string) { return run((u) => store.deleteApplication(u, id)); }
