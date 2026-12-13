import 'server-only';
import { z } from 'zod';

/* Toute variable d'environnement passe par ce schéma : une configuration incomplète échoue tout de suite. */
export const envSchema = z.object({
  APP_URL: z.url().default('http://localhost:3000'),
  DATABASE_URL: z.url().startsWith('postgres'),
  /* Seul le simulateur existe tant que la phase 5 n'est pas ouverte. */
  AI_PROVIDER: z.enum(['mock']).default('mock'),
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
