/* Tarifs de l'API Claude, en dollars par million de tokens, relevés le 14 décembre 2026 sur
   platform.claude.com/docs/en/about-claude/pricing. À vérifier avant tout changement de modèle. */
export const PRICES = {
  'claude-opus-5-5': { label: 'Claude Opus 5.5', input: 4, output: 20, cacheRead: 0.2, cacheWrite: 5 },
  'claude-sonnet-5-5': { label: 'Claude Sonnet 5.5', input: 2, output: 10, cacheRead: 0.1, cacheWrite: 2.5 },
  /* Au-delà de 100 000 tokens d'entrée le tarif est plus élevé ; nos demandes en sont très loin. */
  'claude-haiku-5-5': { label: 'Claude Haiku 5.5', input: 0.1, output: 0.5, cacheRead: 0.01, cacheWrite: 0.125 },
} as const;

export type PricedModel = keyof typeof PRICES;
export type Usage = { input: number; output: number; cacheRead: number; cacheWrite: number };

/* En millionièmes de dollar : un prix par million de tokens est aussi un prix en µ$ par token. */
export function costMicro(model: string, usage: Usage): number {
  /* Un modèle inconnu (repli choisi par le service) est compté au tarif le plus élevé de la liste. */
  const p = PRICES[model as PricedModel] ?? PRICES['claude-opus-5-5'];
  return Math.ceil(usage.input * p.input + usage.output * p.output + usage.cacheRead * p.cacheRead + usage.cacheWrite * p.cacheWrite);
}
