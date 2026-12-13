import 'server-only';
import { z } from 'zod';

export const isLocalUrl = (url: string) => ['localhost', '127.0.0.1'].includes(new URL(url).hostname);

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
    /* La limitation des essais ne se coupe que pour les tests, sur la machine locale. */
    AUTH_RATE_LIMIT: z.enum(['on', 'off']).default('on'),
    /* Seul le simulateur existe tant que la phase 5 n'est pas ouverte. */
    /* Navigateur qui produit les PDF : « msedge » en local ; vide pour le Chromium de Playwright en production. */
    PDF_BROWSER_CHANNEL: z.string().default('msedge'),
    PDF_BASE_URL: z.url().optional(),
    AI_PROVIDER: z.enum(['mock']).default('mock'),
  })
  .superRefine((env, ctx) => {
    const refuse = (path: string, message: string) => ctx.addIssue({ code: 'custom', path: [path], message });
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
