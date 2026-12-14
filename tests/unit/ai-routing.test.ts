/* Attribution des modèles : rien de plus cher sans autorisation écrite. */
import { describe, expect, it } from 'vitest';
import { envSchema } from '../../src/server/env';
import { modelFor, TASK_TIERS } from '../../src/server/ai/routing';

const base = { DATABASE_URL: 'postgres://u@localhost/x', AUTH_SECRET: 'x'.repeat(32) };
const valid = (extra: Record<string, string>) => envSchema.safeParse({ ...base, ...extra }).success;

describe('modèle par fonction', () => {
  it('confie le simple à Haiku, le complexe à Sonnet, et rien à Opus par défaut', () => {
    expect(modelFor('correct', '')).toBe('claude-haiku-5-5');
    expect(modelFor('adapt', '')).toBe('claude-sonnet-5-5');
    expect(Object.keys(TASK_TIERS).map((t) => modelFor(t as keyof typeof TASK_TIERS, ''))).not.toContain('claude-opus-5-5');
  });
  it('accepte une autre attribution, fonction par fonction', () => {
    expect(modelFor('adapt', 'adapt=claude-haiku-5-5, letter=claude-sonnet-5-5')).toBe('claude-haiku-5-5');
    expect(valid({ AI_TASK_MODELS: 'adapt=claude-haiku-5-5' })).toBe(true);
  });
  it('refuse Opus sans autorisation, et toute faute de frappe', () => {
    expect(valid({ AI_TASK_MODELS: 'letter=claude-opus-5-5' })).toBe(false);
    expect(valid({ AI_TASK_MODELS: 'letter=claude-opus-5-5', AI_ALLOW_PREMIUM: 'true' })).toBe(true);
    for (const wrong of ['letter=opus', 'lettre=claude-haiku-5-5', 'letter', 'letter=claude-haiku-5-5=x']) expect(valid({ AI_TASK_MODELS: wrong })).toBe(false);
  });
  it('plafonne les essais à un dollar tant que rien n’est réglé', () => {
    expect(envSchema.parse(base)).toMatchObject({ AI_TOTAL_CAP_USD: 1, AI_ALLOW_PREMIUM: 'false', AI_ALLOW_PAID_CALLS: 'false', AI_PROVIDER: 'mock' });
  });
});
