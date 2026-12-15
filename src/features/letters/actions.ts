'use server';

/* Actions sur les lettres : session vérifiée, et seuls les objets du compte sont touchés. */
import { z } from 'zod';
import type { Result } from '@/features/account/actions';
import { OFFER_MAX } from '@/features/ats/store';
import { CvError, getCv } from '@/features/cv/store';
import { aiAction } from '@/server/ai/action';
import { profileOf, scrubber } from '@/server/ai/redact';
import { runTask } from '@/server/ai/service';
import { actionAllowed, TOO_MANY_ACTIONS } from '@/server/auth/throttle';
import { getSession } from '@/server/auth/session';
import { composeLetter } from './compose';
import * as store from './store';
import { logError } from '@/server/log';

const wanted = z.object({
  cvId: z.uuid(), company: z.string().trim().min(1).max(100), role: z.string().trim().min(1).max(100),
  who: z.string().trim().max(100), why: z.string().trim().max(600), offer: z.string().trim().max(OFFER_MAX),
  tone: z.enum(['sobre', 'chaleureux', 'direct']), length: z.enum(['courte', 'complete']),
});

export async function generateLetter(input: z.input<typeof wanted>) {
  return aiAction(async (userId) => {
    const parsed = wanted.safeParse(input);
    if (!parsed.success) throw new CvError('INVALID');
    const v = parsed.data;
    const cv = (await getCv(userId, v.cvId)).content;
    const clean = scrubber(cv.name);
    /* Le destinataire reste ici : il n'est pas transmis. */
    const { data, meta } = await runTask(userId, 'letter', { profile: profileOf(cv), company: v.company, role: v.role, why: clean(v.why), offer: clean(v.offer), tone: v.tone, length: v.length });
    return { data: { text: composeLetter(cv, v, v.tone, data.body), removed: data.removed }, meta };
  });
}

async function run<T>(work: (userId: string) => Promise<T>): Promise<Result<T>> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'Votre session a expiré. Reconnectez-vous.' };
  if (!(await actionAllowed(session.user.id))) return { ok: false, error: TOO_MANY_ACTIONS };
  try {
    return { ok: true, data: await work(session.user.id) };
  } catch (error) {
    if (error instanceof CvError) return { ok: false, error: error.code === 'INVALID' ? 'Indiquez l’entreprise, le poste et le texte de la lettre.' : error.code === 'LIMIT' ? 'Vous avez atteint le nombre maximal de lettres. Supprimez-en une.' : 'Cette lettre n’existe plus.' };
    logError('Lettre', error);
    return { ok: false, error: 'L’opération a échoué. Réessayez dans un instant.' };
  }
}

export async function saveLetter(input: store.LetterInput) { return run((userId) => store.saveLetter(userId, input)); }
export async function removeLetter(id: string) { return run((userId) => store.deleteLetter(userId, id)); }
