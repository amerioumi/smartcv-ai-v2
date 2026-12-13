import { describe, expect, it } from 'vitest';
import { safeNext } from '@/lib/routes';
import { envSchema } from '@/server/env';

const DATABASE_URL = 'postgresql://user:secret@127.0.0.1:5433/db';
const base = { DATABASE_URL, AUTH_SECRET: 'x'.repeat(32) };
const production = { ...base, APP_URL: 'https://exemple.fr', EMAIL_TRANSPORT: 'smtp', SMTP_URL: 'smtps://u:p@smtp.exemple.fr:465' };

describe('configuration', () => {
  it('utilise le simulateur d’IA par défaut', () => {
    expect(envSchema.parse(base).AI_PROVIDER).toBe('mock');
  });
  it('refuse une configuration incomplète', () => {
    expect(envSchema.safeParse({}).success).toBe(false);
    expect(envSchema.safeParse({ DATABASE_URL }).success).toBe(false);
    expect(envSchema.safeParse({ ...base, AUTH_SECRET: 'court' }).success).toBe(false);
    expect(envSchema.safeParse({ ...base, EMAIL_TRANSPORT: 'smtp' }).success).toBe(false);
  });
  it('refuse un fournisseur d’IA non activé', () => {
    expect(envSchema.safeParse({ ...base, AI_PROVIDER: 'anthropic' }).success).toBe(false);
  });
  it('interdit les facilités de développement en production', () => {
    expect(envSchema.safeParse(production).success).toBe(true);
    expect(envSchema.safeParse({ ...production, EMAIL_TRANSPORT: 'outbox' }).success).toBe(false);
    expect(envSchema.safeParse({ ...production, AUTH_RATE_LIMIT: 'off' }).success).toBe(false);
    expect(envSchema.safeParse({ ...production, APP_URL: 'http://exemple.fr' }).success).toBe(false);
  });
});

describe('redirection après connexion', () => {
  it('n’accepte que les pages privées de l’application', () => {
    expect(safeNext('/documents')).toBe('/documents');
    expect(safeNext('/profil#securite')).toBe('/profil#securite');
    expect(safeNext('/createur?modele=filet')).toBe('/createur?modele=filet');
    for (const hostile of ['https://pirate.example', '//pirate.example', '/\\pirate.example', 'javascript:alert(1)', '/api/compte/export', '/connexion', undefined])
      expect(safeNext(hostile)).toBe('/tableau-de-bord');
  });
});
