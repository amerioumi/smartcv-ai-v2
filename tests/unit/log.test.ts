/* Journalisation : aucune donnée personnelle ni aucun secret dans les lignes écrites. */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { logError, scrub } from '../../src/server/log';

describe('scrub', () => {
  it.each([
    ['une adresse e-mail', 'échec pour nora.fabre@example.com', 'nora.fabre@example.com'],
    ['une clé du fournisseur', 'clé sk-ant-api03-ABCDEFGH1234567890 refusée', 'sk-ant-api03-ABCDEFGH1234567890'],
    ['une adresse de base de données', 'connexion à postgres://smartcv:Motdepasse1@db:5432/smartcv impossible', 'Motdepasse1'],
    ['un jeton', 'Authorization: Bearer abcdef0123456789abcdef0123456789', 'abcdef0123456789abcdef0123456789'],
    ['un téléphone', 'appel du 06 12 34 56 78', '06 12 34 56 78'],
    ['un secret long', 'secret ZmFrZXNlY3JldGZha2VzZWNyZXRmYWtlc2VjcmV0MTIzNDU2', 'ZmFrZXNlY3JldGZha2VzZWNyZXRmYWtlc2VjcmV0MTIzNDU2'],
  ])('masque %s', (_, text, secret) => {
    expect(scrub(text)).not.toContain(secret);
  });
  it('limite la longueur et garde le sens', () => {
    expect(scrub('relation "cv" does not exist')).toBe('relation "cv" does not exist');
    expect(scrub('mot '.repeat(300))).toHaveLength(300);
  });
});

describe('logError', () => {
  afterEach(() => vi.restoreAllMocks());
  it('écrit une ligne JSON sans la pile d’appels ni les valeurs', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    logError('CV', Object.assign(new Error('insertion refusée pour jean@example.com'), { code: '23505' }));
    const line = JSON.parse(spy.mock.calls[0]![0] as string) as Record<string, string>;
    expect(line).toMatchObject({ level: 'error', scope: 'CV', code: '23505', type: 'Error' });
    expect(line.message).not.toContain('jean@example.com');
    expect(JSON.stringify(line)).not.toContain('stack');
  });
  it('accepte une valeur qui n’est pas une erreur, sans la recopier', () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    logError('Analyse', { cv: { name: 'Nora Fabre' } });
    expect(spy.mock.calls[0]![0]).not.toContain('Nora');
  });
});
