/* Envoi des rappels par e-mail : seulement aux personnes qui les ont demandés, une seule fois par échéance,
   à leur adresse de compte. Sûr si plusieurs instances l'exécutent en même temps (l'envoi est réservé en base avant l'e-mail). */
import 'server-only';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { and, eq, gte, sql } from 'drizzle-orm';
import { dueNotices, noticeText } from '@/features/applications/notices';
import { listApplications } from '@/features/applications/store';
import { getDb, withUser } from '@/server/db/client';
import { consent, profile, reminderSent, reminderSubscriber, user } from '@/server/db/schema';
import { reminderMail } from '@/server/email/messages';
import { sendMail } from '@/server/email/send';
import { getEnv } from '@/server/env';
import { logError, logInfo } from '@/server/log';
import { TERMS_VERSION } from '@/server/legal';

/* Au plus 10 rappels par personne et par jour : une erreur de date ne doit pas devenir un envoi en masse. */
const DAILY_MAX = 10;
const BATCH = 200;

/* Lien de désabonnement : signé, donc impossible à fabriquer pour le compte d'une autre personne. */
export const unsubscribeToken = (userId: string) => createHmac('sha256', getEnv().AUTH_SECRET).update(`rappels:${userId}`).digest('base64url');
export function validUnsubscribe(userId: string, token: string) {
  const expected = Buffer.from(unsubscribeToken(userId)), given = Buffer.from(token);
  return expected.length === given.length && timingSafeEqual(expected, given);
}
export const unsubscribeUrl = (userId: string) => `${getEnv().APP_URL}/api/rappels/desabonnement?u=${encodeURIComponent(userId)}&t=${unsubscribeToken(userId)}`;

/* Retire tous les rappels du compte et date le retrait. */
export async function unsubscribe(userId: string): Promise<void> {
  await withUser(userId, async (tx) => {
    const [before] = await tx.select({ a: profile.notifyInterview, b: profile.notifyFollowUp }).from(profile).where(eq(profile.userId, userId));
    await tx.update(profile).set({ notifyInterview: false, notifyFollowUp: false, updatedAt: new Date() }).where(eq(profile.userId, userId));
    if (before?.a || before?.b) await tx.insert(consent).values({ userId, kind: 'reminders', granted: false, version: TERMS_VERSION });
    await tx.delete(reminderSubscriber).where(eq(reminderSubscriber.userId, userId));
  });
}

export type RunResult = { users: number; sent: number; failed: number };

export async function sendDueReminders(now = new Date(), options: { daily?: boolean } = {}): Promise<RunResult> {
  const result: RunResult = { users: 0, sent: 0, failed: 0 };
  const env = getEnv();
  let after = '';
  for (;;) {
    const people = await getDb().select({ id: user.id, email: user.email })
      .from(reminderSubscriber).innerJoin(user, eq(user.id, reminderSubscriber.userId))
      .where(and(eq(user.emailVerified, true), sql`${user.id} > ${after}`)).orderBy(user.id).limit(BATCH);
    if (!people.length) break;
    after = people.at(-1)!.id;
    for (const person of people) {
      try {
        result.sent += await remindOne(person.id, person.email, now, env.APP_URL, options.daily ?? false);
        result.users++;
      } catch (error) {
        result.failed++;
        logError('Rappels', error);
      }
    }
  }
  if (result.sent || result.failed) logInfo('Rappels', `${result.sent} envoyé(s), ${result.failed} échec(s)`);
  return result;
}

async function remindOne(userId: string, email: string, now: Date, appUrl: string, daily: boolean): Promise<number> {
  const plan = await withUser(userId, async (tx) => {
    const [prefs] = await tx.select({ followUp: profile.notifyFollowUp, interview: profile.notifyInterview }).from(profile).where(eq(profile.userId, userId));
    if (!prefs || (!prefs.followUp && !prefs.interview)) return { prefs: null, today: 0 };
    const [today] = await tx.select({ n: sql<number>`count(*)::int` }).from(reminderSent).where(and(eq(reminderSent.userId, userId), gte(reminderSent.sentAt, new Date(now.getTime() - 24 * 3600_000))));
    return { prefs, today: today?.n ?? 0 };
  });
  if (!plan.prefs) return 0;
  const notices = dueNotices(await listApplications(userId), plan.prefs, now, daily);
  let sent = 0, budget = DAILY_MAX - plan.today;
  for (const notice of notices) {
    if (budget <= 0) break;
    /* Réservé avant l'envoi : une deuxième instance ne peut pas l'envoyer aussi. */
    const claimed = await withUser(userId, (tx) => tx.insert(reminderSent).values({ userId, applicationId: notice.app.id, kind: notice.kind, dueKey: notice.key }).onConflictDoNothing().returning({ id: reminderSent.id }));
    if (!claimed.length) continue;
    try {
      const text = noticeText(notice);
      await sendMail({ to: email, ...reminderMail(text, `${appUrl}/candidatures?ouvrir=${notice.app.id}`, unsubscribeUrl(userId)), headers: unsubscribeHeaders(unsubscribeUrl(userId)) });
      sent++; budget--;
    } catch (error) {
      /* L'envoi a échoué : la réservation est levée pour un nouvel essai au prochain passage. */
      await withUser(userId, (tx) => tx.delete(reminderSent).where(eq(reminderSent.id, claimed[0]!.id)));
      throw error;
    }
  }
  return sent;
}

const unsubscribeHeaders = (url: string) => ({ 'List-Unsubscribe': `<${url}>`, 'List-Unsubscribe-Post': 'List-Unsubscribe=One-Click' });
