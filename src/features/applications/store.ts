/* Candidatures d'un compte : lecture, écriture et historique. Chaque requête passe par `withUser` (sécurité par ligne). */
import 'server-only';
import { and, asc, count, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { CvError, getCv } from '@/features/cv/store';
import { getLetter } from '@/features/letters/store';
import { withUser } from '@/server/db/client';
import { application, applicationEvent } from '@/server/db/schema';
import { addDays, applicationInput, closed, FOLLOW_UP_DAYS, MAX_APPLICATIONS, parisNow, STATUSES, type AppDoc, type AppEvent, type ApplicationInput, type EventKind, type Status } from './model';

type Row = typeof application.$inferSelect;
type Tx = Parameters<Parameters<typeof withUser>[1]>[0];

const toDoc = (r: Row): AppDoc => ({
  id: r.id, cvId: r.cvId, letterId: r.letterId, company: r.company, role: r.role, status: r.status as Status,
  offerUrl: r.offerUrl, offerText: r.offerText, contactName: r.contactName, contactEmail: r.contactEmail, contactPhone: r.contactPhone, notes: r.notes,
  appliedOn: r.appliedOn, followUpOn: r.followUpOn, interviewAt: r.interviewAt, archived: r.archivedAt !== null,
  createdAt: r.createdAt.toISOString(), updatedAt: r.updatedAt.toISOString(),
});
const toEvent = (r: typeof applicationEvent.$inferSelect): AppEvent => ({ id: r.id, applicationId: r.applicationId, kind: r.kind as EventKind, fromStatus: r.fromStatus as Status | null, toStatus: r.toStatus as Status | null, at: r.createdAt.toISOString() });
const own = (userId: string, id: string) => and(eq(application.id, id), eq(application.userId, userId));
const idOf = (value: unknown) => { const parsed = z.uuid().safeParse(value); if (!parsed.success) throw new CvError('NOT_FOUND'); return parsed.data; };
const blank = (v: string) => (v === '' ? null : v);

export const listApplications = (userId: string): Promise<AppDoc[]> =>
  withUser(userId, async (tx) => (await tx.select().from(application).where(eq(application.userId, userId)).orderBy(desc(application.updatedAt))).map(toDoc));

/* Tout l'historique du compte : les statistiques en ont besoin (étapes atteintes). */
export const listEvents = (userId: string): Promise<AppEvent[]> =>
  withUser(userId, async (tx) => (await tx.select().from(applicationEvent).where(eq(applicationEvent.userId, userId)).orderBy(asc(applicationEvent.createdAt))).map(toEvent));

const historyOf = async (tx: Tx, userId: string, id: string) =>
  (await tx.select().from(applicationEvent).where(and(eq(applicationEvent.userId, userId), eq(applicationEvent.applicationId, id))).orderBy(asc(applicationEvent.createdAt))).map(toEvent);

/* Règles de suivi : l'envoi date la candidature et programme une relance ; une réponse définitive la supprime. */
export function settle(data: z.output<typeof applicationInput>, before: Status | null, now = new Date()) {
  const today = parisNow(now).day;
  let appliedOn = blank(data.appliedOn), followUpOn = blank(data.followUpOn);
  if (data.status === 'sent' && before !== 'sent') {
    appliedOn ??= today;
    if (!followUpOn) followUpOn = addDays(appliedOn > today ? appliedOn : today, FOLLOW_UP_DAYS);
  }
  if (closed(data)) followUpOn = null;
  return { appliedOn, followUpOn, interviewAt: blank(data.interviewAt) };
}

async function checkLinks(userId: string, data: { cvId: string | null; letterId: string | null }) {
  if (data.cvId) await getCv(userId, data.cvId);
  if (data.letterId) await getLetter(userId, data.letterId);
}

const parse = (value: unknown) => {
  const parsed = applicationInput.safeParse(value);
  if (!parsed.success) throw new CvError('INVALID');
  return parsed.data;
};
const columns = (data: z.output<typeof applicationInput>, dates: ReturnType<typeof settle>) => ({
  cvId: data.cvId, letterId: data.letterId, company: data.company, role: data.role, status: data.status,
  offerUrl: data.offerUrl, offerText: data.offerText, contactName: data.contactName, contactEmail: data.contactEmail, contactPhone: data.contactPhone, notes: data.notes, ...dates,
});

const log = (tx: Tx, userId: string, applicationId: string, kind: EventKind, fromStatus: Status | null, toStatus: Status | null) =>
  tx.insert(applicationEvent).values({ userId, applicationId, kind, fromStatus, toStatus });

export type Saved = { app: AppDoc; history: AppEvent[] };

export async function createApplication(userId: string, value: unknown): Promise<Saved> {
  const data = parse(value);
  await checkLinks(userId, data);
  return withUser(userId, async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`application:${userId}`}))`);
    const [have] = await tx.select({ n: count() }).from(application).where(eq(application.userId, userId));
    if ((have?.n ?? 0) >= MAX_APPLICATIONS) throw new CvError('LIMIT');
    const [row] = await tx.insert(application).values({ userId, ...columns(data, settle(data, null)) }).returning();
    await log(tx, userId, row!.id, 'created', null, data.status);
    return { app: toDoc(row!), history: await historyOf(tx, userId, row!.id) };
  });
}

export async function updateApplication(userId: string, id: unknown, value: unknown): Promise<Saved> {
  const appId = idOf(id);
  const data = parse(value);
  await checkLinks(userId, data);
  return withUser(userId, async (tx) => {
    const [current] = await tx.select().from(application).where(own(userId, appId));
    if (!current) throw new CvError('NOT_FOUND');
    const [row] = await tx.update(application).set({ ...columns(data, settle(data, current.status as Status)), updatedAt: new Date() }).where(own(userId, appId)).returning();
    if (current.status !== data.status) await log(tx, userId, appId, 'status', current.status as Status, data.status);
    return { app: toDoc(row!), history: await historyOf(tx, userId, appId) };
  });
}

/* Le glisser-déposer et le menu : seul le statut change, le reste est conservé. */
export async function moveApplication(userId: string, id: unknown, status: unknown): Promise<Saved> {
  const appId = idOf(id);
  const next = z.enum(STATUSES).safeParse(status);
  if (!next.success) throw new CvError('INVALID');
  return withUser(userId, async (tx) => {
    const [current] = await tx.select().from(application).where(own(userId, appId));
    if (!current) throw new CvError('NOT_FOUND');
    if (current.status === next.data) return { app: toDoc(current), history: await historyOf(tx, userId, appId) };
    const data = parse({ ...toInput(current), status: next.data });
    const [row] = await tx.update(application).set({ ...columns(data, settle(data, current.status as Status)), updatedAt: new Date() }).where(own(userId, appId)).returning();
    await log(tx, userId, appId, 'status', current.status as Status, next.data);
    return { app: toDoc(row!), history: await historyOf(tx, userId, appId) };
  });
}

const toInput = (r: Row): ApplicationInput => ({
  company: r.company, role: r.role, status: r.status as Status, cvId: r.cvId, letterId: r.letterId, offerUrl: r.offerUrl, offerText: r.offerText,
  contactName: r.contactName, contactEmail: r.contactEmail, contactPhone: r.contactPhone, notes: r.notes,
  appliedOn: r.appliedOn ?? '', followUpOn: r.followUpOn ?? '', interviewAt: r.interviewAt ?? '',
});

/* « Relancée » : l'événement est enregistré, et la prochaine relance est fixée ou supprimée. */
export async function followUp(userId: string, id: unknown, nextOn: unknown): Promise<Saved> {
  const appId = idOf(id);
  const next = z.union([z.literal(''), z.string().regex(/^\d{4}-\d{2}-\d{2}$/)]).safeParse(nextOn);
  if (!next.success) throw new CvError('INVALID');
  return withUser(userId, async (tx) => {
    const [row] = await tx.update(application).set({ followUpOn: blank(next.data), updatedAt: new Date() }).where(own(userId, appId)).returning();
    if (!row) throw new CvError('NOT_FOUND');
    await log(tx, userId, appId, 'followup', row.status as Status, row.status as Status);
    return { app: toDoc(row), history: await historyOf(tx, userId, appId) };
  });
}

export async function archiveApplication(userId: string, id: unknown, archived: boolean): Promise<Saved> {
  const appId = idOf(id);
  return withUser(userId, async (tx) => {
    const [row] = await tx.update(application).set({ archivedAt: archived ? new Date() : null, updatedAt: new Date() }).where(own(userId, appId)).returning();
    if (!row) throw new CvError('NOT_FOUND');
    await log(tx, userId, appId, archived ? 'archived' : 'restored', row.status as Status, row.status as Status);
    return { app: toDoc(row), history: await historyOf(tx, userId, appId) };
  });
}

export const deleteApplication = (userId: string, id: unknown): Promise<void> =>
  withUser(userId, async (tx) => {
    const removed = await tx.delete(application).where(own(userId, idOf(id))).returning({ id: application.id });
    if (!removed.length) throw new CvError('NOT_FOUND');
  });

export const getHistory = (userId: string, id: unknown): Promise<AppEvent[]> =>
  withUser(userId, (tx) => historyOf(tx, userId, idOf(id)));
