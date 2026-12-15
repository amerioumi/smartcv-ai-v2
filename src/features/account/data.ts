import 'server-only';
import { desc, eq } from 'drizzle-orm';
import { exportAnalyses } from '@/features/ats/store';
import { exportCvs } from '@/features/cv/store';
import { listInterviews } from '@/features/interview/store';
import { listApplications, listEvents } from '@/features/applications/store';
import { listLetters } from '@/features/letters/store';
import { getDb, withUser } from '@/server/db/client';
import { aiUsage, auditLog, consent, profile, reminderSent, session, user } from '@/server/db/schema';

/* Lectures du compte. L'identifiant vient toujours de la session, jamais du navigateur. */
export async function getAccount(userId: string) {
  return withUser(userId, async (tx) => {
    const [row] = await tx.select().from(profile).where(eq(profile.userId, userId));
    const [ai] = await tx.select({ kind: consent.kind, granted: consent.granted, createdAt: consent.createdAt }).from(consent).where(eq(consent.userId, userId)).orderBy(desc(consent.id)).then((rows) => rows.filter((r) => r.kind === 'ai'));
    if (!row) throw new Error('Profil introuvable.');
    return { ...row, aiConsent: ai?.granted ?? false };
  });
}

export type Account = Awaited<ReturnType<typeof getAccount>>;

/* Export RGPD : tout ce qui est lié au compte, sans secrets (mot de passe, jetons, codes). */
export async function exportData(userId: string) {
  const [identity] = await getDb().select({ name: user.name, email: user.email, emailVerified: user.emailVerified, twoFactorEnabled: user.twoFactorEnabled, createdAt: user.createdAt }).from(user).where(eq(user.id, userId));
  const sessions = await getDb().select({ createdAt: session.createdAt, updatedAt: session.updatedAt, expiresAt: session.expiresAt, ipAddress: session.ipAddress, userAgent: session.userAgent }).from(session).where(eq(session.userId, userId));
  const own = await withUser(userId, async (tx) => ({
    profile: (await tx.select().from(profile).where(eq(profile.userId, userId)))[0],
    consents: await tx.select({ kind: consent.kind, granted: consent.granted, version: consent.version, createdAt: consent.createdAt }).from(consent).where(eq(consent.userId, userId)),
    reminders: await tx.select({ kind: reminderSent.kind, dueKey: reminderSent.dueKey, sentAt: reminderSent.sentAt }).from(reminderSent).where(eq(reminderSent.userId, userId)),
    securityEvents: await tx.select({ event: auditLog.event, createdAt: auditLog.createdAt }).from(auditLog).where(eq(auditLog.userId, userId)),
    aiRequests: await tx.select({ task: aiUsage.task, provider: aiUsage.provider, model: aiUsage.model, inputTokens: aiUsage.inputTokens, outputTokens: aiUsage.outputTokens, costMicroUsd: aiUsage.costMicro, status: aiUsage.status, result: aiUsage.result, createdAt: aiUsage.createdAt }).from(aiUsage).where(eq(aiUsage.userId, userId)),
  }));
  return { exportedAt: new Date().toISOString(), account: identity, sessions, ...own, cvs: await exportCvs(userId), analyses: await exportAnalyses(userId), letters: await listLetters(userId), applications: await listApplications(userId), applicationHistory: await listEvents(userId), reminders: own.reminders, interviews: await listInterviews(userId) };
}
