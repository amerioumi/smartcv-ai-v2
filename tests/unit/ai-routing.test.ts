/* Attribution des modèles : rien de plus cher sans autorisation écrite. */
import { describe, expect, it } from 'vitest';
import { envSchema } from '../../src/server/env';
import { modelFor, premiumTasks, TASK_TIERS } from '../../src/server/ai/routing';

const base = { DATABASE_URL: 'postgres://u@localhost/x', AUTH_SECRET: 'x'.repeat(32) };
const valid = (extra: Record<string, string>) => envSchema.safeParse({ ...base, ...extra }).success;

describe('modèle par fonction', () => {
  it('suit les résultats des essais : Haiku pour le simple, Sonnet pour le reste, Opus pour rien', () => {
    expect(['correct', 'improve', 'adapt'].map((t) => modelFor(t as keyof typeof TASK_TIERS, ''))).toEqual(Array(3).fill('claude-haiku-5-5'));
    expect(['summary', 'letter', 'questions', 'feedback', 'bilan'].map((t) => modelFor(t as keyof typeof TASK_TIERS, ''))).toEqual(Array(5).fill('claude-sonnet-5-5'));
    expect(premiumTasks('')).toEqual([]);
  });
  it('se réattribue sans toucher au code, vers moins cher ou plus cher', () => {
    expect(modelFor('summary', 'summary=claude-haiku-5-5')).toBe('claude-haiku-5-5');
    expect(premiumTasks('summary=claude-opus-5-5')).toEqual(['summary']);
  });
  it('n’active le payant avec Opus que sur autorisation, sans repli vers un autre modèle', () => {
    const paid = { AI_PROVIDER: 'claude', AI_ALLOW_PAID_CALLS: 'true' };
    expect(valid({ AI_PROVIDER: 'mock' })).toBe(true);
    expect(valid(paid)).toBe(true);
    expect(valid({ ...paid, AI_TASK_MODELS: 'summary=claude-opus-5-5' })).toBe(false);
    expect(valid({ ...paid, AI_TASK_MODELS: 'summary=claude-opus-5-5', AI_ALLOW_PREMIUM: 'true' })).toBe(true);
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
