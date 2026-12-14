'use server';

/* Actions sur les entretiens : session vérifiée, et seuls les entretiens du compte sont touchés. */
import { z } from 'zod';
import type { Result } from '@/features/account/actions';
import { MAX_ANSWER, MIN_ANSWER } from '@/features/ai/limits';
import { OFFER_MAX } from '@/features/ats/store';
import { CvError, getCv } from '@/features/cv/store';
import { aiAction } from '@/server/ai/action';
import { profileOf, scrubber } from '@/server/ai/redact';
import { runTask } from '@/server/ai/service';
import { getSession } from '@/server/auth/session';
import * as store from './store';

const wanted = z.object({
  cvId: z.uuid(), role: z.string().trim().min(1).max(100), company: z.string().trim().max(100),
  kind: z.enum(['rh', 'metier']), offer: z.string().trim().max(OFFER_MAX),
});

export async function startInterview(input: z.input<typeof wanted>) {
  return aiAction(async (userId) => {
    const parsed = wanted.safeParse(input);
    if (!parsed.success) throw new CvError('INVALID');
    const { cvId, ...v } = parsed.data;
    const cv = (await getCv(userId, cvId)).content;
    await store.ensureRoom(userId);
    const clean = scrubber(cv.name);
    const { data, meta } = await runTask(userId, 'questions', { profile: profileOf(cv), role: v.role, company: v.company, kind: v.kind, offer: clean(v.offer) });
    return { data: await store.createInterview(userId, { ...v, questions: data }), meta };
  });
}

export async function answerQuestion(id: string, index: number, answer: string) {
  return aiAction(async (userId) => {
    const text = z.string().trim().min(MIN_ANSWER).max(MAX_ANSWER).safeParse(answer);
    if (!text.success) throw new CvError('INVALID');
    const current = await store.getInterview(userId, id);
    const turn = current.turns[index];
    if (!turn) throw new CvError('NOT_FOUND');
    const { data, meta } = await runTask(userId, 'feedback', { role: current.role, question: turn.question, answer: scrubber('')(text.data) });
    /* Un nouveau retour périme le bilan. */
    const saved = await store.updateInterview(userId, id, (fresh) => ({ turns: fresh.turns.map((t, i) => (i === index ? { ...t, answer: text.data, feedback: data } : t)), report: null }));
    return { data: saved, meta };
  });
}

export async function reviewInterview(id: string) {
  return aiAction(async (userId) => {
    const current = await store.getInterview(userId, id);
    const clean = scrubber('');
    const turns = current.turns.flatMap((t) => (t.feedback ? [{ question: t.question, answer: clean(t.answer), note: t.feedback.note }] : []));
    if (!turns.length) throw new CvError('INVALID');
    const { data, meta } = await runTask(userId, 'bilan', { role: current.role, turns });
    return { data: await store.updateInterview(userId, id, () => ({ report: data })), meta };
  });
}

export async function removeInterview(id: string): Promise<Result> {
  const session = await getSession();
  if (!session) return { ok: false, error: 'Votre session a expiré. Reconnectez-vous.' };
  try {
    await store.deleteInterview(session.user.id, id);
    return { ok: true, data: undefined };
  } catch (error) {
    if (error instanceof CvError) return { ok: false, error: 'Cet entretien n’existe plus.' };
    console.error('Entretien :', error instanceof Error ? error.message : error);
    return { ok: false, error: 'L’opération a échoué. Réessayez dans un instant.' };
  }
}
