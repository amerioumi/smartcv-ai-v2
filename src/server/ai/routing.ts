/* Quel modèle pour quelle fonction. Haiku pour les tâches simples, Sonnet pour les tâches complexes,
   Opus réservé à d'éventuelles fonctionnalités premium, jamais sans autorisation écrite.
   Aucun changement de modèle n'est automatique : ni repli, ni montée en gamme. */
import type { AiTask } from '@/features/ai/types';
import { PRICES, type PricedModel } from './pricing';

export type Tier = 'simple' | 'complex' | 'premium';
export const TIER_MODELS: Record<Tier, PricedModel> = { simple: 'claude-haiku-5-5', complex: 'claude-sonnet-5-5', premium: 'claude-opus-5-5' };

/* Aucune fonction n'est « premium » aujourd'hui : ce choix viendra, au besoin, du protocole comparatif. */
export const TASK_TIERS: Record<AiTask, Tier> = {
  correct: 'simple', questions: 'simple',
  improve: 'complex', summary: 'complex', adapt: 'complex', letter: 'complex', feedback: 'complex', bilan: 'complex',
};

const isTask = (value: string): value is AiTask => Object.hasOwn(TASK_TIERS, value);
const isModel = (value: string): value is PricedModel => Object.hasOwn(PRICES, value);

/* `AI_TASK_MODELS` : « fonction=modèle », séparés par des virgules. Rend `null` si une entrée est inconnue. */
export function parseOverrides(value: string): Partial<Record<AiTask, PricedModel>> | null {
  const out: Partial<Record<AiTask, PricedModel>> = {};
  for (const entry of value.split(',').map((e) => e.trim()).filter(Boolean)) {
    const [task = '', model = '', ...rest] = entry.split('=').map((e) => e.trim());
    if (rest.length || !isTask(task) || !isModel(model)) return null;
    out[task] = model;
  }
  return out;
}

export const modelFor = (task: AiTask, overrides: string): PricedModel => parseOverrides(overrides)?.[task] ?? TIER_MODELS[TASK_TIERS[task]];
