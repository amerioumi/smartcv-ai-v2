'use server';

/* L'assistant sur les CV. Le texte envoyé est relu dans le CV enregistré du compte, jamais reçu du navigateur. */
import { z } from 'zod';
import type { Result } from '@/features/account/actions';
import { OFFER_MAX } from '@/features/ats/store';
import { CvError, duplicateCv, getCv, renameCv, saveCv } from '@/features/cv/store';
import { aiAction } from '@/server/ai/action';
import { profileOf, scrubber } from '@/server/ai/redact';
import { runTask } from '@/server/ai/service';
import { getSession } from '@/server/auth/session';
import { MIN_OFFER } from './limits';

export async function assistCv(cvId: string, mode: 'improve' | 'correct' | 'summary') {
  return aiAction(async (userId) => {
    const task = z.enum(['improve', 'correct', 'summary']).parse(mode);
    const doc = await getCv(userId, cvId);
    return runTask(userId, task, { profile: profileOf(doc.content) });
  });
}

export async function adaptCv(cvId: string, offer: string) {
  return aiAction(async (userId) => {
    const text = z.string().trim().min(MIN_OFFER).max(OFFER_MAX).safeParse(offer);
    if (!text.success) throw new CvError('INVALID');
    const doc = await getCv(userId, cvId);
    return runTask(userId, 'adapt', { profile: profileOf(doc.content), offer: scrubber(doc.content.name)(text.data) });
  });
}

/* La version adaptée est un nouveau document : l'original reste tel quel. */
export async function saveAdapted(cvId: string, content: unknown, name: string): Promise<Result<{ id: string }>> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'Votre session a expiré. Reconnectez-vous.' };
  const userId = session.user.id;
  try {
    const copy = await duplicateCv(userId, cvId);
    await saveCv(userId, { id: copy.id, version: copy.version, content, model: copy.model, accent: copy.accent });
    await renameCv(userId, copy.id, name);
    return { ok: true, data: { id: copy.id } };
  } catch (error) {
    if (error instanceof CvError) return { ok: false, error: error.code === 'LIMIT' ? 'Vous avez atteint le nombre maximal de CV.' : 'La version adaptée n’a pas pu être enregistrée.' };
    console.error('Adaptation :', error instanceof Error ? error.message : error);
    return { ok: false, error: 'La version adaptée n’a pas pu être enregistrée.' };
  }
}
