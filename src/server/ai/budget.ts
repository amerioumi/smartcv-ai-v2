/* La caisse commune à tous les comptes et au protocole comparatif : un total depuis le début (le plafond
   d'essai) et un total par mois. La dépense la plus forte possible est réservée avant l'appel. */
import 'server-only';
import { eq, inArray, sql } from 'drizzle-orm';
import { getDb } from '@/server/db/client';
import { aiBudget } from '@/server/db/schema';
import { getEnv } from '@/server/env';
import { AiError } from './errors';
import { costMicro } from './pricing';

const MICRO = 1_000_000;
/* La ligne du total depuis le début ; les autres portent un mois, « 2026-12 ». */
export const TOTAL = 'total';
export const period = () => new Date().toISOString().slice(0, 7);

/* Ajoute aux deux totaux seulement si aucun plafond n'est dépassé. Chaque ajout tient en une instruction
   qui verrouille sa ligne : deux demandes simultanées ne peuvent pas passer ensemble. */
export async function reserve(amount: number): Promise<void> {
  if (amount === 0) return;
  const env = getEnv();
  await getDb().transaction(async (tx) => {
    for (const [key, cap, code] of [[TOTAL, env.AI_TOTAL_CAP_USD, 'BUDGET_TOTAL'], [period(), env.AI_GLOBAL_MONTHLY_USD, 'BUDGET_GLOBAL']] as const) {
      const limit = Math.round(cap * MICRO);
      if (amount > limit) throw new AiError(code);
      const rows = await tx.insert(aiBudget).values({ period: key, costMicro: amount })
        .onConflictDoUpdate({ target: aiBudget.period, set: { costMicro: sql`${aiBudget.costMicro} + ${amount}` }, setWhere: sql`${aiBudget.costMicro} + ${amount} <= ${limit}` })
        .returning({ total: aiBudget.costMicro });
      if (!rows.length) throw new AiError(code);
    }
  });
}

/* Remplace la réservation par le coût réel, et compte les envois effectivement faits. */
export async function settle(reserved: number, cost: number, attempts: number): Promise<void> {
  const delta = cost - reserved;
  if (delta === 0 && attempts === 0) return;
  await getDb().update(aiBudget).set({ costMicro: sql`greatest(0, ${aiBudget.costMicro} + ${delta})`, calls: sql`${aiBudget.calls} + ${attempts}` }).where(inArray(aiBudget.period, [TOTAL, period()]));
}

/* Ce qu'un échec a coûté. Sans réponse, on ignore si la demande a été facturée : après un délai dépassé,
   l'estimation la plus forte reste comptée. */
export const billed = (error: AiError, reserved: number) => (error.usage ? costMicro(error.usage.model, error.usage) : error.code === 'TIMEOUT' ? reserved : 0);

export async function totalSpend() {
  const [row] = await getDb().select({ cost: aiBudget.costMicro, calls: aiBudget.calls }).from(aiBudget).where(eq(aiBudget.period, TOTAL));
  return { cost: row?.cost ?? 0, calls: row?.calls ?? 0, cap: Math.round(getEnv().AI_TOTAL_CAP_USD * MICRO) };
}
