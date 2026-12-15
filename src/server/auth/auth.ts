import 'server-only';
import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { APIError, createAuthMiddleware } from 'better-auth/api';
import { nextCookies } from 'better-auth/next-js';
import { emailOTP, twoFactor } from 'better-auth/plugins';
import { after } from 'next/server';
import { audit } from '@/server/audit';
import { getDb, withUser } from '@/server/db/client';
import * as schema from '@/server/db/schema';
import { codeMail, existingAccountMail, noticeMail } from '@/server/email/messages';
import { sendMail } from '@/server/email/send';
import { getEnv } from '@/server/env';
import { TERMS_VERSION } from '@/server/legal';
import { inviteAccepted } from './invite';
import { deviceCookieName, issueDevice, KNOWN_DEVICE_MAX_AGE, readDevice } from './known-device';
import { allow, forget } from './throttle';

/* Par adresse e-mail : nombre d'essais ou d'envois permis, et durée de la fenêtre. Les appareils connus
   ont chacun leur compteur ; tous les inconnus partagent celui de l'adresse. */
const PER_EMAIL: Record<string, [kind: string, max: number, windowMs: number]> = {
  '/sign-in/email': ['signin', 10, 15 * 60_000],
  '/sign-up/email': ['signup', 5, 60 * 60_000],
  '/email-otp/send-verification-otp': ['code', 5, 60 * 60_000],
  '/email-otp/request-password-reset': ['reset', 5, 60 * 60_000],
};

const emailOf = (body: unknown) => String((body as { email?: unknown } | undefined)?.email ?? '').trim().toLowerCase();

/* Les opérations réussies qui prouvent qu'on détient le mot de passe ou la boîte e-mail. */
const PROOFS = new Set(['/sign-in/email', '/email-otp/verify-email', '/email-otp/reset-password']);

const bucket = (kind: string, secret: string, email: string, cookie: string | null | undefined) => {
  const device = readDevice(secret, email, cookie);
  return device ? `${kind}:${device}` : kind;
};

function createAuth() {
  const env = getEnv();
  return betterAuth({
    appName: 'SmartCV AI',
    baseURL: env.APP_URL,
    secret: env.AUTH_SECRET,
    database: drizzleAdapter(getDb(), {
      provider: 'pg',
      schema: { user: schema.user, session: schema.session, account: schema.account, verification: schema.verification, twoFactor: schema.twoFactor, rateLimit: schema.rateLimit },
    }),
    /* Rien ne sort de chez nous. */
    telemetry: { enabled: false },
    emailAndPassword: {
      enabled: true,
      requireEmailVerification: true,
      autoSignIn: false,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      revokeSessionsOnPasswordReset: true,
      /* L'inscription répond pareil que l'adresse existe ou non : c'est le titulaire qu'on prévient. */
      onExistingUserSignUp: async ({ user }) => sendMail({ to: user.email, ...existingAccountMail() }),
      onPasswordReset: async ({ user }) => {
        await audit(user.id, 'password_reset');
        await sendMail({ to: user.email, ...noticeMail('Le mot de passe de votre compte vient d’être réinitialisé.') });
      },
    },
    emailVerification: {
      autoSignInAfterVerification: true,
      sendOnSignIn: true,
      afterEmailVerification: async (user) => audit(user.id, 'email_verified'),
    },
    session: { expiresIn: 60 * 60 * 24 * 7, updateAge: 60 * 60 * 24 },
    user: { deleteUser: { enabled: true } },
    rateLimit: {
      enabled: env.AUTH_RATE_LIMIT === 'on',
      storage: 'database',
      window: 60,
      max: 60,
      customRules: {
        '/sign-in/email': { window: 60, max: 5 },
        '/sign-up/email': { window: 60, max: 5 },
        '/email-otp/*': { window: 60, max: 5 },
        '/two-factor/*': { window: 60, max: 5 },
      },
    },
    advanced: {
      cookiePrefix: 'smartcv',
      /* Explicite : la bibliothèque coupe sinon ce contrôle pendant les tests, qui ne le vérifieraient pas. */
      disableOriginCheck: false,
      useSecureCookies: env.APP_URL.startsWith('https://'),
      /* Les e-mails partent après la réponse : sa durée ne dit pas si l'adresse a un compte. */
      backgroundTasks: { handler: (task) => { try { after(task); } catch { void task; } } },
    },
    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        const body = (ctx.body ?? {}) as Record<string, unknown>;
        const refuse = (code: string) => new APIError('BAD_REQUEST', { code, message: code });
        const limit = env.AUTH_RATE_LIMIT === 'on' ? PER_EMAIL[ctx.path] : undefined;
        /* Comptée que l'adresse ait un compte ou non : la réponse ne le révèle pas. */
        const email = emailOf(body);
        if (limit && !(await allow(bucket(limit[0], env.AUTH_SECRET, email, ctx.getCookie(deviceCookieName(email))), email, limit[1], limit[2])))
          throw new APIError('TOO_MANY_REQUESTS', { code: 'RATE_LIMITED', message: 'RATE_LIMITED' });
        if (ctx.path === '/sign-up/email') {
          if (body.acceptTerms !== true) throw refuse('TERMS_REQUIRED');
          const name = typeof body.name === 'string' ? body.name.trim() : '';
          if (!name || name.length > 100) throw refuse('NAME_REQUIRED');
          if (!inviteAccepted(body.inviteCode)) throw refuse('INVITE_INVALID');
        }
        /* Le code de vérification ouvre une session : il ne doit servir qu'à un compte pas encore vérifié,
           sinon l'accès à la boîte e-mail suffirait à contourner le mot de passe et la double authentification. */
        if (ctx.path === '/email-otp/verify-email') {
          const found = await ctx.context.internalAdapter.findUserByEmail(String(body.email ?? '').toLowerCase());
          if (found?.user.emailVerified) throw refuse('INVALID_OTP');
        }
        if (ctx.path === '/email-otp/send-verification-otp' && body.type !== 'email-verification') throw refuse('INVALID_OTP_TYPE');
      }),
      /* Une preuve réussie fait de ce navigateur un appareil connu ; une connexion remet son compteur à zéro. */
      after: createAuthMiddleware(async (ctx) => {
        if (!PROOFS.has(ctx.path) || ctx.context.returned instanceof APIError) return;
        const email = emailOf(ctx.body);
        const name = deviceCookieName(email);
        const known = ctx.getCookie(name);
        if (ctx.path === '/sign-in/email') await forget(bucket('signin', env.AUTH_SECRET, email, known), email);
        if (!readDevice(env.AUTH_SECRET, email, known))
          ctx.setCookie(name, issueDevice(env.AUTH_SECRET, email), {
            httpOnly: true, sameSite: 'lax', path: '/api/auth', maxAge: KNOWN_DEVICE_MAX_AGE, secure: env.APP_URL.startsWith('https://'),
          });
      }),
    },
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            const [firstName = '', ...rest] = user.name.trim().split(/\s+/);
            await withUser(user.id, async (tx) => {
              await tx.insert(schema.profile).values({ userId: user.id, firstName, lastName: rest.join(' ') });
              await tx.insert(schema.consent).values([
                { userId: user.id, kind: 'terms', granted: true, version: TERMS_VERSION },
                { userId: user.id, kind: 'privacy', granted: true, version: TERMS_VERSION },
              ]);
              await tx.insert(schema.auditLog).values({ userId: user.id, event: 'account_created' });
            });
          },
        },
      },
      session: { create: { after: async (session) => audit(session.userId, 'signed_in') } },
    },
    plugins: [
      twoFactor({ issuer: 'SmartCV AI' }),
      emailOTP({
        overrideDefaultEmailVerification: true,
        otpLength: 6,
        expiresIn: 600,
        allowedAttempts: 3,
        storeOTP: 'hashed',
        changeEmail: { enabled: true },
        sendVerificationOTP: async ({ email, otp, type }) => sendMail({ to: email, ...codeMail(type, otp) }),
      }),
      /* Doit rester le dernier : écrit les cookies lors des appels faits depuis une action serveur. */
      nextCookies(),
    ],
  });
}

type Auth = ReturnType<typeof createAuth>;
let instance: Auth | undefined;

/* Créée à la première requête : la construction de l'application n'a pas besoin de la configuration. */
export const getAuth = (): Auth => (instance ??= createAuth());
