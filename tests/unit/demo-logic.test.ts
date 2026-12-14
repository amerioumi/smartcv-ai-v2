import { describe, expect, it } from 'vitest';
import { applySuggestion } from '@/features/ai/apply';
import { isCode, isEmail, passwordStrength } from '@/features/auth/validation';
import { score } from '@/features/cv/score';
import { demoCv } from '@/features/demo/data';
import { feedback, formatTime } from '@/features/interview/coach';
import { composeLetter, countWords } from '@/features/letters/compose';
import { countReached, DEMO_JOBS } from '@/features/pipeline/jobs';

describe('saisies', () => {
  it('valide les adresses et les codes', () => {
    expect(isEmail('a@b.fr')).toBe(true);
    expect(isEmail('a@b')).toBe(false);
    expect(isCode('123456')).toBe(true);
    expect(isCode('12345')).toBe(false);
  });
  it('note la robustesse d’un mot de passe', () => {
    expect(passwordStrength('')).toBe(0);
    expect(passwordStrength('abcdefgh')).toBe(1);
    expect(passwordStrength('Abcdef1!')).toBe(4);
  });
});

describe('règles simples', () => {
  it('le score du CV monte avec les compétences', () => {
    expect(score({ ...demoCv, skills: '' }).total).toBeLessThan(score(demoCv).total);
  });
  it('commente une réponse d’entretien', () => {
    expect(feedback('Je réponds.').map((f) => f[0])).toEqual([false, false, true, false]);
    expect(formatTime(75)).toBe('01:15');
  });
});

describe('propositions acceptées', () => {
  const bullet = { id: 'bullet:0:1', target: 'bullet' as const, experience: 0, line: 1, before: demoCv.experiences[0]!.bullets.split('\n')[1]!, after: '', reason: '' };
  it('remplace la seule ligne visée', () => {
    const next = applySuggestion(demoCv, bullet, 'Nouvelle ligne')!;
    expect(next.experiences[0]!.bullets.split('\n')).toEqual([demoCv.experiences[0]!.bullets.split('\n')[0], 'Nouvelle ligne']);
    expect(next.experiences[1]).toBe(demoCv.experiences[1]);
  });
  it('n’écrase pas un texte modifié depuis la proposition', () => {
    expect(applySuggestion(demoCv, { ...bullet, before: 'autre texte' }, 'Nouvelle ligne')).toBeNull();
    expect(applySuggestion(demoCv, bullet, '  ')).toBeNull();
  });
});

describe('lettres et candidatures', () => {
  it('ajoute à la lettre l’en-tête, l’appel et la signature', () => {
    const text = composeLetter(demoCv, { company: 'Acme', role: 'Designer', who: '' }, 'sobre', 'Corps de la lettre.');
    expect(text).toContain(`${demoCv.name}\n${demoCv.email}`);
    expect(text).toContain('Madame, Monsieur,\n\nCorps de la lettre.');
    expect(text.endsWith(demoCv.name)).toBe(true);
    expect(countWords('  deux mots ')).toBe(2);
  });
  it('compte l’entonnoir en cumulé', () => {
    expect([1, 2, 3, 4].map((lane) => countReached(DEMO_JOBS, lane))).toEqual([12, 7, 4, 1]);
  });
});
