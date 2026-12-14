/* Historique des analyses d'un compte. Le compte vient toujours de la session ; chaque requête le filtre
   et la sécurité par ligne le vérifie une seconde fois. */
import 'server-only';
import { and, desc, eq, notInArray } from 'drizzle-orm';
import { z } from 'zod';
import { CvError } from '@/features/cv/store';
import { withUser } from '@/server/db/client';
import { analysis } from '@/server/db/schema';
import { matchOffer } from './keywords';
import type { Report } from './report';

export const HISTORY = 50;
export const OFFER_MAX = 8000;

/* `parts` : les rubriques du CV au moment de l'analyse, pour recalculer l'adéquation. */
export type Stored = Report & { parts: [string, string][] };
export type Summary = { id: string; cvId: string | null; label: string; technical: number; content: number; match: number | null; createdAt: string };
export type Analysis = Summary & { offer: string; result: Stored };

const columns = { id: analysis.id, cvId: analysis.cvId, label: analysis.label, technical: analysis.technical, content: analysis.content, match: analysis.match, createdAt: analysis.createdAt };
const summary = (row: Omit<Summary, 'createdAt'> & { createdAt: Date }): Summary => ({ id: row.id, cvId: row.cvId, label: row.label, technical: row.technical, content: row.content, match: row.match, createdAt: row.createdAt.toISOString() });
const full = (row: typeof analysis.$inferSelect): Analysis => ({ ...summary(row), offer: row.offer, result: row.result as Stored });
const own = (userId: string, id: string) => and(eq(analysis.id, id), eq(analysis.userId, userId));
const idOf = (value: unknown) => { const parsed = z.uuid().safeParse(value); if (!parsed.success) throw new CvError('NOT_FOUND'); return parsed.data; };

export const saveAnalysis = (userId: string, input: { cvId: string | null; label: string; offer: string; result: Stored }): Promise<Analysis> =>
  withUser(userId, async (tx) => {
    const [row] = await tx.insert(analysis).values({
      userId, cvId: input.cvId, label: input.label.slice(0, 120), offer: input.offer.slice(0, OFFER_MAX), result: input.result,
      technical: input.result.technical, content: input.result.content, match: input.result.match?.score ?? null,
    }).returning();
    /* Au-delà de la limite, les plus anciennes sont effacées. */
    const keep = tx.select({ id: analysis.id }).from(analysis).where(eq(analysis.userId, userId)).orderBy(desc(analysis.createdAt)).limit(HISTORY);
    await tx.delete(analysis).where(and(eq(analysis.userId, userId), notInArray(analysis.id, keep)));
    return full(row!);
  });

export const listAnalyses = (userId: string): Promise<Summary[]> =>
  withUser(userId, async (tx) => (await tx.select(columns).from(analysis).where(eq(analysis.userId, userId)).orderBy(desc(analysis.createdAt))).map(summary));

export const getAnalysis = (userId: string, id: unknown): Promise<Analysis> =>
  withUser(userId, async (tx) => {
    const [row] = await tx.select().from(analysis).where(own(userId, idOf(id)));
    if (!row) throw new CvError('NOT_FOUND');
    return full(row);
  });

export const deleteAnalysis = (userId: string, id: unknown): Promise<void> =>
  withUser(userId, async (tx) => {
    const removed = await tx.delete(analysis).where(own(userId, idOf(id))).returning({ id: analysis.id });
    if (!removed.length) throw new CvError('NOT_FOUND');
  });

/* Termes écartés par la personne : l'adéquation est recalculée, les autres notes ne changent pas. */
export const ignoreTerms = (userId: string, id: unknown, ignored: unknown): Promise<Analysis> =>
  withUser(userId, async (tx) => {
    const list = z.array(z.string().max(80)).max(60).safeParse(ignored);
    if (!list.success) throw new CvError('INVALID');
    const [row] = await tx.select().from(analysis).where(own(userId, idOf(id))).for('update');
    if (!row) throw new CvError('NOT_FOUND');
    const result = row.result as Stored;
    const match = matchOffer(row.offer, result.parts, list.data);
    const [saved] = await tx.update(analysis).set({ result: { ...result, match }, match: match?.score ?? null }).where(own(userId, row.id)).returning();
    return full(saved!);
  });

/* Pour l'export des données personnelles. */
export const exportAnalyses = (userId: string) =>
  withUser(userId, async (tx) => (await tx.select().from(analysis).where(eq(analysis.userId, userId))).map((r) => ({ label: r.label, offer: r.offer, technical: r.technical, content: r.content, match: r.match, createdAt: r.createdAt, result: r.result })));
