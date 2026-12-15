/* Protocole comparatif des trois modèles (docs/PROTOCOLE-IA.md). Lancé par scripts/ai-compare.mjs :
   « plan » estime sans rien envoyer, « rehearse » déroule tout avec le simulateur, « run » appelle Claude. */
import { mkdirSync, writeFileSync } from 'node:fs';
import { it } from 'vitest';
import type { AiTask, Suggestions } from '../src/features/ai/types';
import { matchOffer } from '../src/features/ats/keywords';
import { billed, reserve, settle, totalSpend } from '../src/server/ai/budget';
import { AiError } from '../src/server/ai/errors';
import { escalations, inventions } from '../src/server/ai/guard';
import { factsOf } from '../src/server/ai/redact';
import { costMicro, PRICES, type PricedModel } from '../src/server/ai/pricing';
import { getProvider, inputBound, paidAccess } from '../src/server/ai/provider';
import { contentOf, TASKS } from '../src/server/ai/tasks';
import { CASES, EXPECTED_OUTPUT } from './fixtures';

const MODE = process.env.BENCH_MODE ?? 'plan';
/* Du moins cher au plus cher : si le plafond interrompt l'essai, ce sont les derniers Opus qui manquent. */
const MODELS: PricedModel[] = ['claude-haiku-5-5', 'claude-sonnet-5-5', 'claude-opus-5-5'];
const dollars = (micro: number) => `${(micro / 1_000_000).toFixed(4).replace('.', ',')} $`;

type Result = {
  case: string; task: AiTask; model: PricedModel; status: string; ms: number; input: number; output: number; cost: number; attempts: number;
  proposed: number; rejected: number; coverage: [number | null, number | null] | null; text: string;
  /* Propositions écartées par le contrôle, avec la raison : sans cela, on ne saurait pas pourquoi elles manquent. */
  dropped?: string[];
};

/* Les propositions brutes que le contrôle n'a pas retenues, et ce qu'il leur reproche. */
function droppedOf(raw: { suggestions?: { target: string; experience: number | null; line: number | null; after: string }[] }, kept: Suggestions['suggestions'], profile: Parameters<typeof factsOf>[0]) {
  const ids = new Set(kept.map((s) => s.id));
  return (raw.suggestions ?? []).flatMap((s) => {
    const id = `${s.target}:${s.target === 'bullet' ? s.experience : ''}:${s.target === 'bullet' ? s.line : ''}`;
    if (ids.has(id)) return [];
    const source = factsOf(profile);
    const why = [...inventions(s.after, source), ...escalations(s.after, source)];
    return [`${id} · ${why.join(', ') || 'doublon, identique ou hors CV'} · ${s.after}`];
  });
}

const plan = () => CASES.flatMap((c) => Object.entries(c.tasks).flatMap(([name, input]) => MODELS.map((model) => {
  const task = TASKS[name as AiTask];
  const request = { system: task.system, content: contentOf(input), schema: task.schema, maxTokens: task.maxTokens, effort: task.effort };
  const usage = (tokensIn: number, tokensOut: number) => costMicro(model, { input: tokensIn, output: tokensOut, cacheRead: 0, cacheWrite: 0 });
  return {
    case: c.name, task: name as AiTask, model, input, request,
    expected: usage(Math.ceil((request.system.length + request.content.length) / 3) + 600, EXPECTED_OUTPUT[name as AiTask]),
    worst: usage(inputBound(request), task.maxTokens),
  };
})));

/* Texte lisible d'une réponse, pour la notation à l'aveugle. */
function readable(data: unknown): string {
  if (Array.isArray(data)) return data.map((q, i) => `${i + 1}. ${q}`).join('\n');
  const d = data as Record<string, unknown>;
  if (Array.isArray(d.suggestions)) return (data as Suggestions).suggestions.map((s) => `- [${s.id}] ${s.before || '(vide)'}\n  → ${s.after}`).join('\n') || '(aucune proposition retenue)';
  if (typeof d.body === 'string') return d.body;
  return Object.entries(d).map(([k, v]) => `${k} : ${Array.isArray(v) ? v.join(' ; ') : v}`).join('\n');
}

async function call(entry: ReturnType<typeof plan>[number]): Promise<Result> {
  const task = TASKS[entry.task];
  const provider = getProvider(entry.task, entry.model);
  const estimate = provider.id === 'mock' ? 0 : entry.worst;
  await reserve(estimate);
  const base = { case: entry.case, task: entry.task, model: entry.model, proposed: 0, rejected: 0, coverage: null, text: '' };
  const start = performance.now();
  try {
    const reply = await provider.call({ ...entry.request, simulate: () => task.simulate(entry.input as never) });
    const ms = Math.round(performance.now() - start);
    const cost = provider.id === 'mock' ? 0 : costMicro(reply.model, reply.usage);
    await settle(estimate, cost, provider.id === 'mock' ? 0 : reply.attempts);
    const measured = { ...base, ms, cost, attempts: reply.attempts, input: reply.usage.input, output: reply.usage.output };
    try {
      const data = task.finish(reply.raw, entry.input as never);
      const raw = reply.raw as { suggestions?: unknown[] };
      let coverage: Result['coverage'] = null;
      if (entry.task === 'adapt') {
        const { profile, offer } = entry.input as { profile: unknown; offer: string };
        const after = structuredClone(profile) as { summary: string; title: string; skills: string; experiences: { bullets: string[] }[] };
        for (const s of (data as Suggestions).suggestions) {
          if (s.target === 'bullet') after.experiences[s.experience!]!.bullets[s.line!] = s.after;
          else after[s.target] = s.after;
        }
        coverage = [matchOffer(offer, [['cv', JSON.stringify(profile)]])?.score ?? null, matchOffer(offer, [['cv', JSON.stringify(after)]])?.score ?? null];
      }
      const rejected = (data as { rejected?: number; removed?: number }).rejected ?? (data as { removed?: number }).removed ?? 0;
      const dropped = Array.isArray((data as Suggestions).suggestions) ? droppedOf(raw as never, (data as Suggestions).suggestions, (entry.input as { profile: Parameters<typeof factsOf>[0] }).profile) : undefined;
      return { ...measured, status: 'ok', proposed: raw.suggestions?.length ?? 0, rejected, coverage, text: readable(data), dropped };
    } catch {
      return { ...measured, status: 'réponse inexploitable' };
    }
  } catch (error) {
    const known = error instanceof AiError ? error : null;
    const cost = known ? billed(known, estimate) : 0;
    await settle(estimate, cost, provider.id === 'mock' ? 0 : known?.attempts ?? 1);
    return { ...base, ms: Math.round(performance.now() - start), cost, attempts: known?.attempts ?? 1, input: known?.usage?.input ?? 0, output: known?.usage?.output ?? 0, status: known?.code ?? 'erreur' };
  }
}

function report(results: Result[], wanted: number, dir: string) {
  const sum = (list: Result[], key: 'cost' | 'rejected' | 'proposed' | 'attempts' | 'ms') => list.reduce((n, r) => n + r[key], 0);
  const byModel = MODELS.map((model) => {
    const list = results.filter((r) => r.model === model);
    const ok = list.filter((r) => r.status === 'ok');
    return `| ${PRICES[model].label} | ${ok.length}/${list.length} | ${dollars(sum(list, 'cost'))} | ${ok.length ? (sum(ok, 'ms') / ok.length / 1000).toFixed(1).replace('.', ',') : '—'} s | ${sum(ok, 'rejected')} sur ${sum(ok, 'proposed')} | ${sum(list, 'attempts')} |`;
  });
  const lines = results.map((r) => `| ${r.case} | ${r.task} | ${PRICES[r.model].label} | ${r.status} | ${dollars(r.cost)} | ${(r.ms / 1000).toFixed(1).replace('.', ',')} s | ${r.input} / ${r.output} | ${r.rejected} | ${r.coverage ? `${r.coverage[0]} → ${r.coverage[1]}` : ''} |`);
  writeFileSync(`${dir}/rapport.md`, `# Comparaison des modèles — ${MODE === 'run' ? 'appels réels' : 'RÉPÉTITION avec le simulateur, aucune valeur de qualité'}

${results.length} appel(s) sur ${wanted} prévus. Coût total : ${dollars(sum(results, 'cost'))}.

| Modèle | Réponses | Coût | Durée moyenne | Écartées par le contrôle | Envois |
|---|---|---|---|---|---|
${byModel.join('\n')}

| Cas | Fonction | Modèle | État | Coût | Durée | Tokens (entrée / sortie) | Écartées | Correspondance |
|---|---|---|---|---|---|---|---|---|
${lines.join('\n')}
`);

  /* Notation à l'aveugle : les lettres A, B, C changent d'ordre d'une fiche à l'autre. */
  const key: Record<string, Record<string, string>> = {};
  const groups = [...new Set(results.map((r) => `${r.case} · ${r.task}`))];
  const sheets = groups.map((group, g) => {
    const list = results.filter((r) => `${r.case} · ${r.task}` === group);
    const shuffled = list.map((_, i) => list[(i + g) % list.length]!);
    if (g % 2) shuffled.reverse();
    key[group] = Object.fromEntries(shuffled.map((r, i) => ['ABC'[i]!, r.model]));
    return `## ${group}\n\n${shuffled.map((r, i) => `### Réponse ${'ABC'[i]}\n\n${r.status === 'ok' ? r.text : `(pas de réponse : ${r.status})`}\n\n- Qualité rédactionnelle (1 à 5) :\n- Pertinence (1 à 5) :\n- Fidélité (1 à 5) :\n- Invention ou exagération relevée (citer) :\n`).join('\n')}`;
  });
  writeFileSync(`${dir}/notation.md`, `# Fiches de notation\n\nNoter avant d'ouvrir cle.json.\n\n${sheets.join('\n')}`);
  writeFileSync(`${dir}/cle.json`, JSON.stringify(key, null, 2));
  writeFileSync(`${dir}/resultats.json`, JSON.stringify(results, null, 2));
}

it(`protocole comparatif (${MODE})`, async () => {
  const entries = plan();
  const total = (key: 'expected' | 'worst', model?: PricedModel) => entries.filter((e) => !model || e.model === model).reduce((n, e) => n + e[key], 0);
  console.log(`\n${entries.length} appels prévus (${entries.length / MODELS.length} demandes × ${MODELS.length} modèles)`);
  for (const model of MODELS) console.log(`  ${PRICES[model].label.padEnd(20)} attendu ${dollars(total('expected', model))} · au pire ${dollars(total('worst', model))}`);
  console.log(`  Total                attendu ${dollars(total('expected'))} · au pire ${dollars(total('worst'))} · plus forte demande ${dollars(Math.max(...entries.map((e) => e.worst)))}`);
  if (MODE === 'plan') return;

  if (MODE === 'run') {
    if (!paidAccess()) throw new Error('Appels payants non configurés : AI_PROVIDER=claude, ANTHROPIC_API_KEY et AI_ALLOW_PAID_CALLS=true.');
    const spent = await totalSpend();
    console.log(`Déjà dépensé : ${dollars(spent.cost)} sur ${dollars(spent.cap)}.`);
    if (total('expected') > spent.cap - spent.cost) console.log('Le plafond restant ne couvre pas tout : l’essai s’arrêtera avant la fin.');
  }

  const dir = `.local/ai-bench/${new Date().toISOString().replace(/[:.]/g, '-')}-${MODE}`;
  mkdirSync(dir, { recursive: true });
  const results: Result[] = [];
  for (const entry of entries) {
    try {
      const result = await call(entry);
      results.push(result);
      report(results, entries.length, dir);
      console.log(`${entry.case} · ${entry.task} · ${entry.model} : ${result.status}, ${dollars(result.cost)}`);
      /* Une clé ou un modèle refusé le sera à chaque fois : inutile d'insister. */
      if (result.status === 'CONFIG') break;
    } catch (error) {
      if (!(error instanceof AiError && (error.code === 'BUDGET_TOTAL' || error.code === 'BUDGET_GLOBAL'))) throw error;
      /* La demande suivante pourrait dépasser le plafond : elle n'est pas envoyée. */
      console.log(`Plafond : ${entry.case} · ${entry.task} · ${entry.model} non envoyée.`);
    }
  }
  console.log(`\nRapport : ${dir}`);
}, 3_600_000);
