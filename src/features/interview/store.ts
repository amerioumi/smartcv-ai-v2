/* Entretiens d'entraînement d'un compte : questions, réponses, retours et bilan. */
import 'server-only';
import { and, count, desc, eq } from 'drizzle-orm';
import { z } from 'zod';
import type { Bilan, Feedback } from '@/features/ai/types';
import { CvError } from '@/features/cv/store';
import { withUser } from '@/server/db/client';
import { interview } from '@/server/db/schema';

export const MAX_INTERVIEWS = 30;

export type Turn = { question: string; answer: string; feedback: Feedback | null };
export type Interview = { id: string; role: string; company: string; kind: 'rh' | 'metier'; offer: string; turns: Turn[]; report: Bilan | null; createdAt: string };

const toDoc = (row: typeof interview.$inferSelect): Interview => ({
  id: row.id, role: row.role, company: row.company, kind: row.kind as Interview['kind'], offer: row.offer,
  turns: row.turns as Turn[], report: row.report as Bilan | null, createdAt: row.createdAt.toISOString(),
});
const own = (userId: string, id: string) => and(eq(interview.id, id), eq(interview.userId, userId));
const idOf = (value: unknown) => { const parsed = z.uuid().safeParse(value); if (!parsed.success) throw new CvError('NOT_FOUND'); return parsed.data; };

export const listInterviews = (userId: string): Promise<Interview[]> =>
  withUser(userId, async (tx) => (await tx.select().from(interview).where(eq(interview.userId, userId)).orderBy(desc(interview.createdAt))).map(toDoc));

export const getInterview = (userId: string, id: unknown): Promise<Interview> =>
  withUser(userId, async (tx) => {
    const [row] = await tx.select().from(interview).where(own(userId, idOf(id)));
    if (!row) throw new CvError('NOT_FOUND');
    return toDoc(row);
  });

/* Vérifié avant de préparer les questions, pour ne pas payer un appel dont le résultat serait perdu. */
export const ensureRoom = (userId: string) =>
  withUser(userId, async (tx) => {
    const [have] = await tx.select({ n: count() }).from(interview).where(eq(interview.userId, userId));
    if ((have?.n ?? 0) >= MAX_INTERVIEWS) throw new CvError('LIMIT');
  });

export const createInterview = (userId: string, input: { role: string; company: string; kind: Interview['kind']; offer: string; questions: string[] }): Promise<Interview> =>
  withUser(userId, async (tx) => {
    const { questions, ...data } = input;
    const [row] = await tx.insert(interview).values({ userId, ...data, turns: questions.map((question) => ({ question, answer: '', feedback: null })) }).returning();
    return toDoc(row!);
  });

/* Verrou sur la ligne : deux onglets ne s'effacent pas l'un l'autre. */
export const updateInterview = (userId: string, id: unknown, change: (current: Interview) => Partial<Pick<Interview, 'turns' | 'report'>>): Promise<Interview> =>
  withUser(userId, async (tx) => {
    const [row] = await tx.select().from(interview).where(own(userId, idOf(id))).for('update');
    if (!row) throw new CvError('NOT_FOUND');
    const [saved] = await tx.update(interview).set({ ...change(toDoc(row)), updatedAt: new Date() }).where(own(userId, row.id)).returning();
    return toDoc(saved!);
  });

export const deleteInterview = (userId: string, id: unknown): Promise<void> =>
  withUser(userId, async (tx) => {
    const removed = await tx.delete(interview).where(own(userId, idOf(id))).returning({ id: interview.id });
    if (!removed.length) throw new CvError('NOT_FOUND');
  });
