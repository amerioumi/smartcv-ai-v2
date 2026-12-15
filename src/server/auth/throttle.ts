import 'server-only';
import { createHash, randomUUID } from 'node:crypto';
import { eq, sql } from 'drizzle-orm';
import { getDb } from '@/server/db/client';
import { rateLimit } from '@/server/db/schema';

/* Limite par adresse e-mail, en plus de la limite par adresse IP : celle-ci se falsifie ou se contourne
   en changeant de réseau. La clé est une empreinte : la table ne contient aucune adresse. */
const keyFor = (kind: string, email: string) => `acct:${kind}:${createHash('sha256').update(email).digest('hex')}`;

/* Compte un essai et dit s'il reste dans la limite. Une seule requête, sûre en cas d'appels simultanés. */
export async function allow(kind: string, email: string, max: number, windowMs: number): Promise<boolean> {
  const now = Date.now();
  const expired = sql`${rateLimit.lastRequest} < ${now - windowMs}`;
  const [row] = await getDb()
    .insert(rateLimit)
    .values({ id: randomUUID(), key: keyFor(kind, email), count: 1, lastRequest: now })
    .onConflictDoUpdate({
      target: rateLimit.key,
      set: {
        count: sql`case when ${expired} then 1 else ${rateLimit.count} + 1 end`,
        lastRequest: sql`case when ${expired} then ${now} else ${rateLimit.lastRequest} end`,
      },
    })
    .returning({ count: rateLimit.count });
  return row!.count <= max;
}

export async function forget(kind: string, email: string): Promise<void> {
  await getDb().delete(rateLimit).where(eq(rateLimit.key, keyFor(kind, email)));
}

/* Toute action qui écrit (CV, lettres, candidatures, analyses) : au plus 120 par minute et par compte.
   Un usage normal en fait quelques-unes ; au-delà, c'est un script ou une boucle. */
export const actionAllowed = (userId: string) => allow('action', userId, 120, 60_000);
export const TOO_MANY_ACTIONS = 'Trop d’actions en peu de temps. Patientez une minute.';
