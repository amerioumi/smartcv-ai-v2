import 'server-only';
import { lt } from 'drizzle-orm';
import { getDb } from '@/server/db/client';
import { rateLimit, session, verification } from '@/server/db/schema';

/* La plus longue fenêtre de limitation est d'une heure : au-delà d'un jour, un compteur ne sert plus. */
const COUNTER_LIFETIME = 24 * 60 * 60_000;

/* Efface les sessions expirées, les codes et demandes expirés, les compteurs oubliés.
   Sans effet de bord si plusieurs instances l'exécutent en même temps. */
export async function purgeExpired(now = new Date()) {
  const db = getDb();
  const sessions = await db.delete(session).where(lt(session.expiresAt, now));
  const codes = await db.delete(verification).where(lt(verification.expiresAt, now));
  const counters = await db.delete(rateLimit).where(lt(rateLimit.lastRequest, now.getTime() - COUNTER_LIFETIME));
  return { sessions: sessions.rowCount ?? 0, codes: codes.rowCount ?? 0, counters: counters.rowCount ?? 0 };
}
