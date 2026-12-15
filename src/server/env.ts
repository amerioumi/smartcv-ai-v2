import 'server-only';
import { z } from 'zod';
import { parseOverrides, premiumTasks, TIER_MODELS } from './ai/routing';

export const isLocalUrl = (url: string) => ['localhost', '127.0.0.1'].includes(new URL(url).hostname);

/* Codes d'invitation : séparés par des virgules, 12 caractères au moins (un code trop court se devine). */
export const parseInviteCodes = (raw: string) => raw.split(',').map((c) => c.trim()).filter((c) => c.length >= 12);

/* Toute variable d'environnement passe par ce schéma : une configuration incomplète échoue tout de suite. */
export const envSchema = z
  .object({
    APP_URL: z.url().default('http://localhost:3000'),
    DATABASE_URL: z.url().startsWith('postgres'),
    /* Signe les cookies et chiffre les secrets de double authentification. */
    AUTH_SECRET: z.string().min(32),
    /* outbox : les e-mails sont écrits dans un dossier local au lieu d'être envoyés. */
    EMAIL_TRANSPORT: z.enum(['outbox', 'smtp']).default('outbox'),
    MAIL_DIR: z.string().default('.local/mail'),
    SMTP_URL: z.url().optional(),
    EMAIL_FROM: z.string().default('SmartCV AI <ne-pas-repondre@localhost>'),
    EMAIL_REPLY_TO: z.string().optional(),
    /* Rappels par e-mail : planificateur interne (toutes les 10 minutes) et, si défini, appel externe protégé par ce secret. */
    REMINDERS_SCHEDULER: z.enum(['on', 'off']).default('off'),
    CRON_SECRET: z.string().min(32).optional(),
    /* La limitation des essais ne se coupe que pour les tests, sur la machine locale. */
    AUTH_RATE_LIMIT: z.enum(['on', 'off']).default('on'),
    /* Navigateur qui produit les PDF : « msedge » en local ; vide pour le Chromium de Playwright en production. */
    PDF_BROWSER_CHANNEL: z.string().default('msedge'),
    PDF_BASE_URL: z.url().optional(),
    /* Hébergement serverless (Vercel) : archive du Chromium allégé, téléchargée au premier export ; vide = adresse officielle de la version installée. */
    CHROMIUM_PACK_URL: z.url().optional(),
    /* Connexions simultanées par instance : 10 en local, 1 à 3 en serverless (chaque fonction a sa propre réserve). */
    DB_POOL_MAX: z.coerce.number().int().min(1).max(20).default(10),
    /* Inscription : libre en local ; « invite » exige un code d'invitation (protège les crédits d'IA et l'envoi d'e-mails). */
    SIGNUP_MODE: z.enum(['open', 'invite']).default('open'),
    INVITE_CODES: z.string().default(''),
    /* « mock » : le simulateur, sans frais. « claude » ne sert que si la clé est fournie ET les appels
       payants explicitement autorisés ; sinon le simulateur reste en place. */
    AI_PROVIDER: z.enum(['mock', 'claude']).default('mock'),
    ANTHROPIC_API_KEY: z.string().optional(),
    AI_ALLOW_PAID_CALLS: z.enum(['true', 'false']).default('false'),
    /* « fonction=modèle », pour s'écarter de l'attribution de src/server/ai/routing.ts. */
    AI_TASK_MODELS: z.string().default(''),
    /* Sans cet accord écrit, aucune fonction ne peut être confiée au modèle le plus cher. */
    AI_ALLOW_PREMIUM: z.enum(['true', 'false']).default('false'),
    /* Plafond d'essai : la dépense cumulée depuis le début ne le dépasse jamais. */
    AI_TOTAL_CAP_USD: z.coerce.number().nonnegative().default(1),
    /* Pour les tests seulement : un faux service sur cette machine. */
    AI_BASE_URL: z.url().optional(),
    /* Limites, en dollars et en nombre de demandes. */
    AI_USER_DAILY_CALLS: z.coerce.number().int().nonnegative().default(40),
    AI_USER_DAILY_USD: z.coerce.number().nonnegative().default(0.5),
    AI_USER_MONTHLY_USD: z.coerce.number().nonnegative().default(5),
    AI_GLOBAL_MONTHLY_USD: z.coerce.number().nonnegative().default(20),
  })
  .superRefine((env, ctx) => {
    const refuse = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
    const overrides = parseOverrides(env.AI_TASK_MODELS);
    if (!overrides) refuse('AI_TASK_MODELS', 'fonction ou modèle inconnu');
    else if (env.AI_ALLOW_PREMIUM !== 'true' && (Object.values(overrides).includes(TIER_MODELS.premium) || (env.AI_PROVIDER === 'claude' && env.AI_ALLOW_PAID_CALLS === 'true' && premiumTasks(env.AI_TASK_MODELS).length))) {
      refuse('AI_ALLOW_PREMIUM', 'requis pour confier une fonction au modèle premium (' + premiumTasks(env.AI_TASK_MODELS).join(', ') + ') ; sinon réattribuer ces fonctions avec AI_TASK_MODELS');
    }
    /* La clé ne doit pouvoir partir que chez le fournisseur, ou vers un faux service local. */
    if (env.AI_BASE_URL && !isLocalUrl(env.AI_BASE_URL)) refuse('AI_BASE_URL', 'réservé aux tests locaux');
    if (env.SIGNUP_MODE === 'invite' && !parseInviteCodes(env.INVITE_CODES).length) refuse('INVITE_CODES', 'au moins un code de 12 caractères ou plus, séparés par des virgules');
    if (env.INVITE_CODES && parseInviteCodes(env.INVITE_CODES).length !== env.INVITE_CODES.split(',').filter((c) => c.trim()).length) refuse('INVITE_CODES', 'chaque code doit faire 12 caractères au moins');
    if (env.EMAIL_TRANSPORT === 'smtp' && !env.SMTP_URL) refuse('SMTP_URL', 'requis avec EMAIL_TRANSPORT=smtp');
    if (!isLocalUrl(env.APP_URL)) {
      if (env.EMAIL_TRANSPORT !== 'smtp') refuse('EMAIL_TRANSPORT', 'la boîte locale est réservée au développement');
      if (env.AUTH_RATE_LIMIT !== 'on') refuse('AUTH_RATE_LIMIT', 'obligatoire hors développement');
      if (!env.APP_URL.startsWith('https://')) refuse('APP_URL', 'HTTPS obligatoire');
    }
  });

export type Env = z.infer<typeof envSchema>;

let cached: Env | undefined;

export function getEnv(): Env {
  if (!cached) {
    const result = envSchema.safeParse(process.env);
    if (!result.success) {
      /* Les noms des variables seulement : jamais leurs valeurs dans les journaux. */
      const names = result.error.issues.map((i) => i.path.join('.')).join(', ');
      throw new Error(`Configuration invalide : ${names}`);
    }
    cached = result.data;
  }
  return cached;
}
