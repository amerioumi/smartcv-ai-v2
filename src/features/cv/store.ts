/* Lecture et écriture des CV d'un compte. L'identifiant du compte vient toujours de la session ;
   chaque requête le filtre, et la sécurité par ligne de PostgreSQL le vérifie une seconde fois. */
import 'server-only';
import { and, count, desc, eq, inArray, notInArray, sql } from 'drizzle-orm';
import { z } from 'zod';
import { withUser, type Tx } from '@/server/db/client';
import { cv as cvTable, cvVersion } from '@/server/db/schema';
import { emptyExperience, toAccent, toModel, type Cv, type Model } from './model';
import { cvSchema, docName, LIMITS } from './validation';

export type CvDoc = { id: string; name: string; model: Model; accent: string; content: Cv; version: number; updatedAt: string };

/* Entre deux instantanés automatiques. */
export const SNAPSHOT_EVERY = 10 * 60_000;

export class CvError extends Error {
  constructor(public code: 'NOT_FOUND' | 'CONFLICT' | 'INVALID' | 'LIMIT') { super(code); }
}

const uuid = z.uuid();
const check = <T>(schema: z.ZodType<T>, value: unknown): T => {
  const parsed = schema.safeParse(value);
  if (!parsed.success) throw new CvError('INVALID');
  return parsed.data;
};
const idOf = (value: unknown) => { const parsed = uuid.safeParse(value); if (!parsed.success) throw new CvError('NOT_FOUND'); return parsed.data; };
const modelOf = (value: unknown) => { const model = toModel(value); if (!model) throw new CvError('INVALID'); return model; };
const accentOf = (value: unknown) => { const accent = toAccent(value); if (!accent) throw new CvError('INVALID'); return accent; };

const toDoc = (row: typeof cvTable.$inferSelect): CvDoc => ({
  id: row.id, name: row.name, model: modelOf(row.model), accent: row.accent, content: row.content, version: row.version, updatedAt: row.updatedAt.toISOString(),
});

const own = (userId: string, id: string) => and(eq(cvTable.id, id), eq(cvTable.userId, userId));

async function find(tx: Tx, userId: string, id: string, lock = false) {
  const query = tx.select().from(cvTable).where(own(userId, id));
  const [row] = await (lock ? query.for('update') : query);
  if (!row) throw new CvError('NOT_FOUND');
  return row;
}

async function ensureRoom(tx: Tx, userId: string) {
  /* Deux créations simultanées ne doivent pas dépasser la limite. */
  await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`cv:${userId}`}))`);
  const [row] = await tx.select({ n: count() }).from(cvTable).where(eq(cvTable.userId, userId));
  if ((row?.n ?? 0) >= LIMITS.documents) throw new CvError('LIMIT');
}

export const listCvs = (userId: string): Promise<CvDoc[]> =>
  withUser(userId, async (tx) => (await tx.select().from(cvTable).where(eq(cvTable.userId, userId)).orderBy(desc(cvTable.updatedAt), cvTable.name)).map(toDoc));

export const getCv = (userId: string, id: unknown): Promise<CvDoc> => withUser(userId, async (tx) => toDoc(await find(tx, userId, idOf(id))));

/* Nouveau CV prérempli avec les coordonnées du profil, et rien d'inventé. */
export const createCv = (userId: string, input: { name?: unknown; model?: unknown; accent?: unknown; content?: unknown }, prefill: Partial<Cv> = {}): Promise<CvDoc> =>
  withUser(userId, async (tx) => {
    await ensureRoom(tx, userId);
    const content = check(cvSchema, input.content ?? { name: '', title: '', email: '', phone: '', city: '', summary: '', experiences: [emptyExperience()], education: [], skills: '', ...prefill });
    const name = check(docName, input.name ?? (content.title.trim() ? `CV — ${content.title.trim()}`.slice(0, LIMITS.docName) : 'Mon CV'));
    const [row] = await tx.insert(cvTable).values({ userId, name, model: modelOf(input.model ?? 'colonne'), accent: accentOf(input.accent ?? '#1f5fd6'), content }).returning();
    return toDoc(row!);
  });

/* Instantané de l'état précédent, au plus un par période, les plus anciens étant effacés. */
async function snapshot(tx: Tx, userId: string, row: typeof cvTable.$inferSelect, force: boolean) {
  const [last] = await tx.select({ createdAt: cvVersion.createdAt }).from(cvVersion).where(eq(cvVersion.cvId, row.id)).orderBy(desc(cvVersion.id)).limit(1);
  if (!force && last && Date.now() - last.createdAt.getTime() < SNAPSHOT_EVERY) return;
  await tx.insert(cvVersion).values({ cvId: row.id, userId, model: row.model, accent: row.accent, content: row.content });
  const keep = tx.select({ id: cvVersion.id }).from(cvVersion).where(eq(cvVersion.cvId, row.id)).orderBy(desc(cvVersion.id)).limit(LIMITS.versions);
  await tx.delete(cvVersion).where(and(eq(cvVersion.cvId, row.id), notInArray(cvVersion.id, keep)));
}

export type SaveInput = { id: unknown; version: unknown; content: unknown; model: unknown; accent: unknown };

/* Enregistre si personne n'a écrit depuis la version connue de l'onglet. */
export const saveCv = (userId: string, input: SaveInput): Promise<{ version: number; updatedAt: string }> =>
  withUser(userId, async (tx) => {
    const row = await find(tx, userId, idOf(input.id), true);
    const content = check(cvSchema, input.content);
    const model = modelOf(input.model), accent = accentOf(input.accent);
    if (row.version !== input.version) throw new CvError('CONFLICT');
    await snapshot(tx, userId, row, false);
    const [saved] = await tx.update(cvTable).set({ content, model, accent, version: row.version + 1, updatedAt: new Date() }).where(own(userId, row.id)).returning({ version: cvTable.version, updatedAt: cvTable.updatedAt });
    return { version: saved!.version, updatedAt: saved!.updatedAt.toISOString() };
  });

export const renameCv = (userId: string, id: unknown, name: unknown): Promise<CvDoc> =>
  withUser(userId, async (tx) => {
    const row = await find(tx, userId, idOf(id), true);
    const [saved] = await tx.update(cvTable).set({ name: check(docName, name), updatedAt: new Date() }).where(own(userId, row.id)).returning();
    return toDoc(saved!);
  });

export const duplicateCv = (userId: string, id: unknown): Promise<CvDoc> =>
  withUser(userId, async (tx) => {
    await ensureRoom(tx, userId);
    const row = await find(tx, userId, idOf(id));
    const suffix = ' (copie)';
    const [copy] = await tx.insert(cvTable).values({ userId, name: row.name.slice(0, LIMITS.docName - suffix.length) + suffix, model: row.model, accent: row.accent, content: row.content }).returning();
    return toDoc(copy!);
  });

export const deleteCv = (userId: string, id: unknown): Promise<void> =>
  withUser(userId, async (tx) => {
    const removed = await tx.delete(cvTable).where(own(userId, idOf(id))).returning({ id: cvTable.id });
    if (!removed.length) throw new CvError('NOT_FOUND');
  });

export const listVersions = (userId: string, id: unknown) =>
  withUser(userId, async (tx) => {
    const row = await find(tx, userId, idOf(id));
    const rows = await tx.select({ id: cvVersion.id, createdAt: cvVersion.createdAt, content: cvVersion.content }).from(cvVersion).where(eq(cvVersion.cvId, row.id)).orderBy(desc(cvVersion.id));
    return rows.map((v) => ({ id: v.id, createdAt: v.createdAt.toISOString(), title: v.content.title, experiences: v.content.experiences.length }));
  });

/* Revenir à une version : l'état actuel est d'abord gardé, rien n'est perdu. */
export const restoreVersion = (userId: string, id: unknown, versionId: unknown): Promise<CvDoc> =>
  withUser(userId, async (tx) => {
    const row = await find(tx, userId, idOf(id), true);
    const wanted = check(z.number().int().positive(), versionId);
    const [old] = await tx.select().from(cvVersion).where(and(eq(cvVersion.id, wanted), eq(cvVersion.cvId, row.id)));
    if (!old) throw new CvError('NOT_FOUND');
    await snapshot(tx, userId, row, true);
    const [saved] = await tx.update(cvTable).set({ content: old.content, model: old.model, accent: old.accent, version: row.version + 1, updatedAt: new Date() }).where(own(userId, row.id)).returning();
    return toDoc(saved!);
  });

/* Pour l'export des données personnelles. */
export const exportCvs = (userId: string) =>
  withUser(userId, async (tx) => {
    const rows = await tx.select().from(cvTable).where(eq(cvTable.userId, userId));
    const versions = rows.length
      ? await tx.select({ cvId: cvVersion.cvId, model: cvVersion.model, accent: cvVersion.accent, content: cvVersion.content, createdAt: cvVersion.createdAt }).from(cvVersion).where(inArray(cvVersion.cvId, rows.map((r) => r.id)))
      : [];
    return rows.map((r) => ({ name: r.name, model: r.model, accent: r.accent, content: r.content, createdAt: r.createdAt, updatedAt: r.updatedAt, versions: versions.filter((v) => v.cvId === r.id) }));
  });
