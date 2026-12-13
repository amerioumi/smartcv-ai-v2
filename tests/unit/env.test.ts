import { describe, expect, it } from 'vitest';
import { envSchema } from '@/server/env';

const DATABASE_URL = 'postgresql://user:secret@127.0.0.1:5433/db';

describe('configuration', () => {
  it('utilise le simulateur d’IA par défaut', () => {
    expect(envSchema.parse({ DATABASE_URL }).AI_PROVIDER).toBe('mock');
  });
  it('refuse une configuration sans base de données', () => {
    expect(envSchema.safeParse({}).success).toBe(false);
  });
  it('refuse un fournisseur d’IA non activé', () => {
    expect(envSchema.safeParse({ DATABASE_URL, AI_PROVIDER: 'anthropic' }).success).toBe(false);
  });
});
