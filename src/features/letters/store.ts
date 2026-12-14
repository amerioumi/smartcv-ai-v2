/* Lettres enregistrées d'un compte. */
import 'server-only';
import { and, count, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { MAX_LETTER } from '@/features/ai/limits';
import { CvError, getCv } from '@/features/cv/store';
import { withUser } from '@/server/db/client';
import { letter } from '@/server/db/schema';

export const MAX_LETTERS = 50;

export type LetterDoc = { id: string; cvId: string | null; company: string; role: string; tone: string; length: string; body: string; updatedAt: string };

const input = z.object({
  id: z.uuid().nullable(), cvId: z.uuid().nullable(),
  company: z.string().trim().min(1).max(100), role: z.string().trim().min(1).max(100),
  tone: z.enum(['sobre', 'chaleureux', 'direct']), length: z.enum(['courte', 'complete']),
  body: z.string().trim().min(1).max(MAX_LETTER),
});
export type LetterInput = z.input<typeof input>;

const toDoc = (row: typeof letter.$inferSelect): LetterDoc => ({ id: row.id, cvId: row.cvId, company: row.company, role: row.role, tone: row.tone, length: row.length, body: row.body, updatedAt: row.updatedAt.toISOString() });
const own = (userId: string, id: string) => and(eq(letter.id, id), eq(letter.userId, userId));
const idOf = (value: unknown) => { const parsed = z.uuid().safeParse(value); if (!parsed.success) throw new CvError('NOT_FOUND'); return parsed.data; };

export const listLetters = (userId: string): Promise<LetterDoc[]> =>
  withUser(userId, async (tx) => (await tx.select().from(letter).where(eq(letter.userId, userId)).orderBy(desc(letter.updatedAt))).map(toDoc));

export const getLetter = (userId: string, id: unknown): Promise<LetterDoc> =>
  withUser(userId, async (tx) => {
    const [row] = await tx.select().from(letter).where(own(userId, idOf(id)));
    if (!row) throw new CvError('NOT_FOUND');
    return toDoc(row);
  });

/* Crée ou met à jour. Le CV cité doit appartenir au compte. */
export async function saveLetter(userId: string, value: unknown): Promise<LetterDoc> {
  const parsed = input.safeParse(value);
  if (!parsed.success) throw new CvError('INVALID');
  const { id, ...data } = parsed.data;
  if (data.cvId) await getCv(userId, data.cvId);
  return withUser(userId, async (tx) => {
    if (id) {
      const [row] = await tx.update(letter).set({ ...data, updatedAt: new Date() }).where(own(userId, id)).returning();
      if (!row) throw new CvError('NOT_FOUND');
      return toDoc(row);
    }
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`letter:${userId}`}))`);
    const [have] = await tx.select({ n: count() }).from(letter).where(eq(letter.userId, userId));
    if ((have?.n ?? 0) >= MAX_LETTERS) throw new CvError('LIMIT');
    const [row] = await tx.insert(letter).values({ userId, ...data }).returning();
    return toDoc(row!);
  });
}

export const deleteLetter = (userId: string, id: unknown): Promise<void> =>
  withUser(userId, async (tx) => {
    const removed = await tx.delete(letter).where(own(userId, idOf(id))).returning({ id: letter.id });
    if (!removed.length) throw new CvError('NOT_FOUND');
  });
