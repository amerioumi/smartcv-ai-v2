'use server';

/* Actions du compte. Chacune vérifie la session, valide ses entrées et n'agit que sur le compte connecté. */
import { and, count, desc, eq, gt, ne } from 'drizzle-orm';
import { cookies, headers } from 'next/headers';
import QRCode from 'qrcode';
import { z } from 'zod';
import { OPAQUE_COOKIE, THEME_COOKIE } from '@/lib/preferences';
import { audit } from '@/server/audit';
import { getAuth } from '@/server/auth/auth';
import { getSession } from '@/server/auth/session';
import { getDb, withUser } from '@/server/db/client';
import { aiUsage, auditLog, consent, profile, reminderSubscriber, session as sessionTable, user as userTable } from '@/server/db/schema';
import { noticeMail } from '@/server/email/messages';
import { sendMail } from '@/server/email/send';
import { TERMS_VERSION } from '@/server/legal';

export type Result<T = undefined> = { ok: true; data: T } | { ok: false; error: string };

const done = (): Result => ({ ok: true, data: undefined });
const failed = (error: string): { ok: false; error: string } => ({ ok: false, error });
const EXPIRED = 'Votre session a expiré. Reconnectez-vous.';

async function context() {
  const session = await getSession();
  return session ? { session, userId: session.user.id, headers: await headers() } : null;
}

/* Les actions serveur échappent à la limitation de débit de Better Auth : les essais de mot de passe
   sont donc comptés ici, à 5 par quart d'heure et par compte. */
async function checkPassword(userId: string, password: unknown, requestHeaders: Headers): Promise<string | null> {
  if (typeof password !== 'string' || !password || password.length > 128) return 'Saisissez votre mot de passe.';
  const since = new Date(Date.now() - 15 * 60_000);
  const [failures] = await withUser(userId, (tx) =>
    tx.select({ n: count() }).from(auditLog).where(and(eq(auditLog.userId, userId), eq(auditLog.event, 'password_check_failed'), gt(auditLog.createdAt, since))),
  );
  if ((failures?.n ?? 0) >= 5) return 'Trop d’essais. Réessayez dans un quart d’heure.';
  try {
    await getAuth().api.verifyPassword({ body: { password }, headers: requestHeaders });
    return null;
  } catch {
    await audit(userId, 'password_check_failed');
    return 'Mot de passe incorrect.';
  }
}

const text = (max: number) => z.string().trim().max(max);
const identity = z.object({ firstName: text(60).min(1), lastName: text(60), phone: text(30), jobTitle: text(100), city: text(100) });

export async function saveProfile(input: z.input<typeof identity>): Promise<Result> {
  const ctx = await context();
  if (!ctx) return failed(EXPIRED);
  const parsed = identity.safeParse(input);
  if (!parsed.success) return failed('Vérifiez les champs : le prénom est obligatoire.');
  const data = parsed.data;
  await withUser(ctx.userId, (tx) => tx.update(profile).set({ ...data, updatedAt: new Date() }).where(eq(profile.userId, ctx.userId)));
  await getDb().update(userTable).set({ name: `${data.firstName} ${data.lastName}`.trim(), updatedAt: new Date() }).where(eq(userTable.id, ctx.userId));
  return done();
}

const preferences = z.object({
  theme: z.enum(['dark', 'light']), opaque: z.boolean(), exportFormat: z.enum(['pdf', 'docx']),
  notifyInterview: z.boolean(), notifyFollowUp: z.boolean(), notifyTips: z.boolean(), notifyNews: z.boolean(),
}).partial();

/* Sans session (visiteur), ne fait rien : le thème reste alors dans un cookie. */
export async function savePreferences(input: z.input<typeof preferences>): Promise<Result> {
  const ctx = await context();
  if (!ctx) return done();
  const parsed = preferences.safeParse(input);
  if (!parsed.success || !Object.keys(parsed.data).length) return failed('Réglage inconnu.');
  const data = parsed.data;
  await withUser(ctx.userId, async (tx) => {
    const [before] = await tx.select({ news: profile.notifyNews, interview: profile.notifyInterview, followUp: profile.notifyFollowUp }).from(profile).where(eq(profile.userId, ctx.userId));
    const [after] = await tx.update(profile).set({ ...data, updatedAt: new Date() }).where(eq(profile.userId, ctx.userId)).returning({ interview: profile.notifyInterview, followUp: profile.notifyFollowUp });
    /* Les rappels par e-mail ne partent qu'avec un accord daté ; le retrait de tous les rappels efface l'abonnement. */
    const was = Boolean(before?.interview || before?.followUp), now = Boolean(after?.interview || after?.followUp);
    if (was !== now) await tx.insert(consent).values({ userId: ctx.userId, kind: 'reminders', granted: now, version: TERMS_VERSION });
    if (now) await tx.insert(reminderSubscriber).values({ userId: ctx.userId }).onConflictDoNothing();
    else await tx.delete(reminderSubscriber).where(eq(reminderSubscriber.userId, ctx.userId));
    /* Les nouveautés du produit sont de la prospection : chaque accord ou retrait est daté. */
    if (data.notifyNews !== undefined && data.notifyNews !== before?.news)
      await tx.insert(consent).values({ userId: ctx.userId, kind: 'news', granted: data.notifyNews, version: TERMS_VERSION });
  });
  return done();
}

/* Après connexion : reprend sur cet appareil l'apparence choisie sur le compte. */
export async function applyAccountPreferences(): Promise<Result> {
  const ctx = await context();
  if (!ctx) return failed(EXPIRED);
  const [row] = await withUser(ctx.userId, (tx) => tx.select({ theme: profile.theme, opaque: profile.opaque }).from(profile).where(eq(profile.userId, ctx.userId)));
  if (row) {
    const jar = await cookies();
    const options = { path: '/', maxAge: 31_536_000, sameSite: 'lax' } as const;
    jar.set(THEME_COOKIE, row.theme, options);
    jar.set(OPAQUE_COOKIE, row.opaque ? '1' : '0', options);
  }
  return done();
}

export async function setAiConsent(granted: boolean): Promise<Result> {
  const ctx = await context();
  if (!ctx) return failed(EXPIRED);
  await withUser(ctx.userId, async (tx) => {
    await tx.insert(consent).values({ userId: ctx.userId, kind: 'ai', granted: granted === true, version: TERMS_VERSION });
    if (granted !== true) await tx.update(aiUsage).set({ result: null }).where(eq(aiUsage.userId, ctx.userId));
  });
  return done();
}

export async function changePassword(current: string, next: string): Promise<Result> {
  const ctx = await context();
  if (!ctx) return failed(EXPIRED);
  if (typeof next !== 'string' || next.length < 8 || next.length > 128) return failed('Le nouveau mot de passe doit contenir de 8 à 128 caractères.');
  const wrong = await checkPassword(ctx.userId, current, ctx.headers);
  if (wrong) return failed(wrong);
  await getAuth().api.changePassword({ body: { currentPassword: current, newPassword: next, revokeOtherSessions: true }, headers: ctx.headers });
  await audit(ctx.userId, 'password_changed');
  await sendMail({ to: ctx.session.user.email, ...noticeMail('Le mot de passe de votre compte vient d’être modifié.') });
  return done();
}

/* La session est désignée par son identifiant : son jeton ne quitte jamais le serveur. */
export async function revokeSession(id: string): Promise<Result> {
  const ctx = await context();
  if (!ctx) return failed(EXPIRED);
  const removed = await getDb().delete(sessionTable)
    .where(and(eq(sessionTable.id, String(id)), eq(sessionTable.userId, ctx.userId), ne(sessionTable.id, ctx.session.session.id)))
    .returning({ id: sessionTable.id });
  if (!removed.length) return failed('Cet appareil n’est plus connecté.');
  await audit(ctx.userId, 'session_revoked');
  return done();
}

export async function revokeOtherSessions(): Promise<Result> {
  const ctx = await context();
  if (!ctx) return failed(EXPIRED);
  await getDb().delete(sessionTable).where(and(eq(sessionTable.userId, ctx.userId), ne(sessionTable.id, ctx.session.session.id)));
  await audit(ctx.userId, 'sessions_revoked');
  return done();
}

export type Enrollment = { qr: string; secret: string; backupCodes: string[] };

export async function startTwoFactor(password: string): Promise<Result<Enrollment>> {
  const ctx = await context();
  if (!ctx) return failed(EXPIRED);
  if (ctx.session.user.twoFactorEnabled) return failed('La double authentification est déjà active.');
  const wrong = await checkPassword(ctx.userId, password, ctx.headers);
  if (wrong) return failed(wrong);
  const result = await getAuth().api.enableTwoFactor({ body: { password }, headers: ctx.headers });
  if (!('totpURI' in result)) return failed('Activation impossible.');
  const svg = await QRCode.toString(result.totpURI, { type: 'svg', margin: 1 });
  return {
    ok: true,
    data: { qr: `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`, secret: new URL(result.totpURI).searchParams.get('secret') ?? '', backupCodes: result.backupCodes },
  };
}

/* Appelée une fois le premier code accepté : le journal et l'avertissement ne partent qu'alors. */
export async function confirmTwoFactorEnabled(): Promise<Result> {
  const ctx = await context();
  if (!ctx) return failed(EXPIRED);
  if (!ctx.session.user.twoFactorEnabled) return failed('La double authentification n’est pas active.');
  await audit(ctx.userId, 'two_factor_enabled');
  await sendMail({ to: ctx.session.user.email, ...noticeMail('La double authentification vient d’être activée.') });
  return done();
}

export async function disableTwoFactor(password: string): Promise<Result> {
  const ctx = await context();
  if (!ctx) return failed(EXPIRED);
  const wrong = await checkPassword(ctx.userId, password, ctx.headers);
  if (wrong) return failed(wrong);
  await getAuth().api.disableTwoFactor({ body: { password }, headers: ctx.headers });
  await audit(ctx.userId, 'two_factor_disabled');
  await sendMail({ to: ctx.session.user.email, ...noticeMail('La double authentification vient d’être désactivée.') });
  return done();
}

export async function renewBackupCodes(password: string): Promise<Result<string[]>> {
  const ctx = await context();
  if (!ctx) return failed(EXPIRED);
  const wrong = await checkPassword(ctx.userId, password, ctx.headers);
  if (wrong) return failed(wrong);
  const result = await getAuth().api.generateBackupCodes({ body: { password }, headers: ctx.headers });
  await audit(ctx.userId, 'backup_codes_renewed');
  return { ok: true, data: result.backupCodes };
}

export async function requestEmailChange(newEmail: string, password: string): Promise<Result> {
  const ctx = await context();
  if (!ctx) return failed(EXPIRED);
  const email = z.email().max(254).safeParse(String(newEmail).trim().toLowerCase());
  if (!email.success) return failed('Saisissez une adresse e-mail valide.');
  if (email.data === ctx.session.user.email) return failed('C’est déjà votre adresse.');
  const wrong = await checkPassword(ctx.userId, password, ctx.headers);
  if (wrong) return failed(wrong);
  /* Une adresse déjà prise ne reçoit rien : la réponse reste la même. */
  const [taken] = await getDb().select({ id: userTable.id }).from(userTable).where(eq(userTable.email, email.data));
  if (!taken) await getAuth().api.requestEmailChangeEmailOTP({ body: { newEmail: email.data }, headers: ctx.headers });
  await sendMail({ to: ctx.session.user.email, ...noticeMail('Un changement d’adresse e-mail vient d’être demandé sur votre compte.') });
  return done();
}

export async function confirmEmailChange(newEmail: string, code: string): Promise<Result> {
  const ctx = await context();
  if (!ctx) return failed(EXPIRED);
  try {
    await getAuth().api.changeEmailEmailOTP({ body: { newEmail: String(newEmail).trim().toLowerCase(), otp: String(code) }, headers: ctx.headers });
  } catch {
    return failed('Code incorrect ou expiré. Après trois essais, demandez un nouveau code.');
  }
  await audit(ctx.userId, 'email_changed');
  return done();
}

export async function deleteAccount(password: string, confirmation: string): Promise<Result> {
  const ctx = await context();
  if (!ctx) return failed(EXPIRED);
  if (confirmation !== 'SUPPRIMER') return failed('Tapez SUPPRIMER pour confirmer.');
  const wrong = await checkPassword(ctx.userId, password, ctx.headers);
  if (wrong) return failed(wrong);
  const email = ctx.session.user.email;
  await getAuth().api.deleteUser({ body: { password }, headers: ctx.headers });
  await sendMail({ to: email, subject: 'Votre compte a été supprimé', text: 'Votre compte SmartCV AI et ses données ont été supprimés à votre demande.\n\n— SmartCV AI' });
  return done();
}

/* Liste des appareils, pour la page du profil. */
export async function listSessions() {
  const ctx = await context();
  if (!ctx) return [];
  const rows = await getDb().select().from(sessionTable).where(and(eq(sessionTable.userId, ctx.userId), gt(sessionTable.expiresAt, new Date()))).orderBy(desc(sessionTable.updatedAt));
  return rows.map((s) => ({ id: s.id, userAgent: s.userAgent ?? '', updatedAt: s.updatedAt.toISOString(), current: s.id === ctx.session.session.id }));
}
