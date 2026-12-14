/* Point de passage unique vers un modèle : accord de la personne, cache, limites, réservation de la
   dépense, appel, contrôle de la réponse, comptabilité. */
import 'server-only';
import { createHash } from 'node:crypto';
import { and, desc, eq, gte, isNotNull, lt, sql } from 'drizzle-orm';
import type { AiMeta, AiTask } from '@/features/ai/types';
import { getDb, withUser } from '@/server/db/client';
import { aiBudget, aiUsage, consent } from '@/server/db/schema';
import { getEnv } from '@/server/env';
import { AiError } from './errors';
import { costMicro } from './pricing';
import { getProvider } from './provider';
import { TASKS, type Inputs, type Outputs } from './tasks';

const MICRO = 1_000_000;
const MAX_INPUT = 40_000;

const startOfDay = () => new Date(new Date().toISOString().slice(0, 10));
const startOfMonth = () => new Date(`${new Date().toISOString().slice(0, 7)}-01`);
export const period = () => new Date().toISOString().slice(0, 7);

export async function hasConsent(userId: string): Promise<boolean> {
  const [last] = await withUser(userId, (tx) => tx.select({ granted: consent.granted }).from(consent).where(and(eq(consent.userId, userId), eq(consent.kind, 'ai'))).orderBy(desc(consent.id)).limit(1));
  return last?.granted ?? false;
}

/* Ajoute au total du mois, seulement si le plafond n'est pas dépassé : une seule instruction, donc
   deux demandes simultanées ne peuvent pas passer ensemble. */
async function reserveGlobal(amount: number, cap: number): Promise<boolean> {
  if (amount === 0) return true;
  if (amount > cap) return false;
  const rows = await getDb().insert(aiBudget).values({ period: period(), costMicro: amount })
    .onConflictDoUpdate({ target: aiBudget.period, set: { costMicro: sql`${aiBudget.costMicro} + ${amount}` }, setWhere: sql`${aiBudget.costMicro} + ${amount} <= ${cap}` })
    .returning({ total: aiBudget.costMicro });
  return rows.length > 0;
}
const adjustGlobal = (delta: number) => (delta === 0 ? Promise.resolve() : getDb().update(aiBudget).set({ costMicro: sql`greatest(0, ${aiBudget.costMicro} + ${delta})` }).where(eq(aiBudget.period, period())));

export async function spent(userId: string) {
  const [row] = await withUser(userId, (tx) => tx.select({
    calls: sql<number>`count(*) filter (where ${aiUsage.createdAt} >= ${startOfDay().toISOString()})::int`,
    day: sql<number>`coalesce(sum(${aiUsage.costMicro}) filter (where ${aiUsage.createdAt} >= ${startOfDay().toISOString()}), 0)::float8`,
    month: sql<number>`coalesce(sum(${aiUsage.costMicro}), 0)::float8`,
  }).from(aiUsage).where(and(eq(aiUsage.userId, userId), gte(aiUsage.createdAt, startOfMonth()))));
  return row ?? { calls: 0, day: 0, month: 0 };
}

/* Ce que la personne voit de sa consommation, avec ses limites. Montants en millionièmes de dollar. */
export async function usageSummary(userId: string) {
  const env = getEnv();
  const total = await spent(userId);
  const tasks = await withUser(userId, (tx) => tx.select({
    task: aiUsage.task,
    requests: sql<number>`count(*)::int`,
    input: sql<number>`coalesce(sum(${aiUsage.inputTokens}), 0)::int`,
    output: sql<number>`coalesce(sum(${aiUsage.outputTokens}), 0)::int`,
    cost: sql<number>`coalesce(sum(${aiUsage.costMicro}), 0)::float8`,
  }).from(aiUsage).where(and(eq(aiUsage.userId, userId), gte(aiUsage.createdAt, startOfMonth()))).groupBy(aiUsage.task).orderBy(aiUsage.task));
  return { ...total, tasks, simulated: getProvider().id === 'mock', maxCalls: env.AI_USER_DAILY_CALLS, maxDay: env.AI_USER_DAILY_USD * MICRO, maxMonth: env.AI_USER_MONTHLY_USD * MICRO };
}
export type UsageSummary = Awaited<ReturnType<typeof usageSummary>>;

export async function runTask<K extends AiTask>(userId: string, name: K, input: Inputs[K]): Promise<{ data: Outputs[K]; meta: AiMeta }> {
  if (!(await hasConsent(userId))) throw new AiError('CONSENT');
  const env = getEnv();
  const task = TASKS[name];
  const provider = getProvider();
  /* « < » est échappé : une annonce ne peut pas refermer la balise des données. */
  const content = `<donnees>\n${JSON.stringify(input).replace(/</g, '\\u003c')}\n</donnees>`;
  if (content.length > MAX_INPUT) throw new AiError('TOO_LONG');
  const hash = createHash('sha256').update(`${provider.id}\n${provider.model}\n${name}\n${content}`).digest('hex');
  const meta = { simulated: provider.id === 'mock', cached: false };
  /* Ce que coûterait la réponse la plus longue : réservé avant l'appel. */
  const estimate = provider.id === 'mock' ? 0 : costMicro(provider.model, { input: Math.ceil((task.system.length + content.length) / 2.5), output: task.maxTokens, cacheRead: 0, cacheWrite: 0 });

  const reserved = await withUser(userId, async (tx) => {
    /* Une demande à la fois par compte pour ces vérifications. */
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${userId}))`);
    /* Les réponses ne servent qu'à ne pas refaire la même demande pendant un jour. */
    await tx.update(aiUsage).set({ result: null }).where(and(eq(aiUsage.userId, userId), isNotNull(aiUsage.result), lt(aiUsage.createdAt, new Date(Date.now() - 24 * 3600_000))));
    const same = await tx.select().from(aiUsage).where(and(eq(aiUsage.userId, userId), eq(aiUsage.inputHash, hash), gte(aiUsage.createdAt, new Date(Date.now() - 24 * 3600_000)))).orderBy(desc(aiUsage.id));
    const done = same.find((r) => r.status === 'ok' && r.result !== null);
    if (done) return { cached: done.result };
    if (same.some((r) => r.status === 'pending' && r.createdAt.getTime() > Date.now() - 90_000)) throw new AiError('PENDING');

    const [use] = await tx.select({
      calls: sql<number>`count(*) filter (where ${aiUsage.createdAt} >= ${startOfDay().toISOString()})::int`,
      day: sql<number>`coalesce(sum(${aiUsage.costMicro}) filter (where ${aiUsage.createdAt} >= ${startOfDay().toISOString()}), 0)::float8`,
      month: sql<number>`coalesce(sum(${aiUsage.costMicro}), 0)::float8`,
    }).from(aiUsage).where(and(eq(aiUsage.userId, userId), gte(aiUsage.createdAt, startOfMonth())));
    if (use!.calls >= env.AI_USER_DAILY_CALLS) throw new AiError('CALLS');
    if (use!.day + estimate > env.AI_USER_DAILY_USD * MICRO) throw new AiError('BUDGET_DAY');
    if (use!.month + estimate > env.AI_USER_MONTHLY_USD * MICRO) throw new AiError('BUDGET_MONTH');
    const [row] = await tx.insert(aiUsage).values({ userId, task: name, provider: provider.id, model: provider.model, costMicro: estimate, status: 'pending', inputHash: hash }).returning({ id: aiUsage.id });
    return { id: row!.id };
  });
  if ('cached' in reserved) return { data: task.finish(reserved.cached, input), meta: { ...meta, cached: true } };

  const close = (values: Partial<typeof aiUsage.$inferInsert>) => withUser(userId, (tx) => tx.update(aiUsage).set(values).where(eq(aiUsage.id, reserved.id)));
  if (!(await reserveGlobal(estimate, env.AI_GLOBAL_MONTHLY_USD * MICRO))) {
    await withUser(userId, (tx) => tx.delete(aiUsage).where(eq(aiUsage.id, reserved.id)));
    throw new AiError('BUDGET_GLOBAL');
  }

  try {
    const reply = await provider.call({ system: task.system, content, schema: task.schema, maxTokens: task.maxTokens, effort: task.effort, simulate: () => task.simulate(input) });
    const cost = provider.id === 'mock' ? 0 : costMicro(reply.model, reply.usage);
    let data: Outputs[K];
    try {
      data = task.finish(reply.raw, input);
    } catch {
      await close({ status: 'failed', inputTokens: reply.usage.input, outputTokens: reply.usage.output, costMicro: cost, model: reply.model });
      await adjustGlobal(cost - estimate);
      throw new AiError('INVALID_OUTPUT');
    }
    await close({ status: 'ok', inputTokens: reply.usage.input + reply.usage.cacheRead + reply.usage.cacheWrite, outputTokens: reply.usage.output, costMicro: cost, model: reply.model, result: reply.raw });
    await adjustGlobal(cost - estimate);
    return { data, meta };
  } catch (error) {
    if (error instanceof AiError && error.code === 'INVALID_OUTPUT' && !error.usage) throw error;
    /* Sans réponse, on ignore si la demande a été facturée : après un délai dépassé, l'estimation reste. */
    const usage = error instanceof AiError ? error.usage : undefined;
    const cost = usage ? costMicro(usage.model, usage) : error instanceof AiError && error.code === 'TIMEOUT' ? estimate : 0;
    await close({ status: 'failed', costMicro: cost, inputTokens: usage?.input ?? 0, outputTokens: usage?.output ?? 0 });
    await adjustGlobal(cost - estimate);
    if (error instanceof AiError) throw error;
    console.error('IA :', error instanceof Error ? error.message : error);
    throw new AiError('UNAVAILABLE');
  }
}
