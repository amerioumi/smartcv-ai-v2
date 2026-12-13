import { describe, expect, it } from 'vitest';
import { analyse, matchScore } from '@/features/adaptation/analyse';
import { criterionScores, ISSUES, totalScore, verdict } from '@/features/ats/analysis';
import { isCode, isEmail, passwordStrength } from '@/features/auth/validation';
import { score } from '@/features/cv/score';
import { demoCv } from '@/features/demo/data';
import { feedback, formatTime } from '@/features/interview/coach';
import { countWords, writeLetter } from '@/features/letters/write';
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

describe('analyses simulées', () => {
  const all = new Set(ISSUES.map((_, i) => i));
  it('le score ATS part de 72 et reste borné', () => {
    expect(totalScore(new Set())).toBe(72);
    expect(totalScore(all)).toBe(92);
    expect(criterionScores(all).every((v) => v <= 96)).toBe(true);
    expect([verdict(72), verdict(75), verdict(85)]).toEqual(['À renforcer', 'Solide', 'Très lisible']);
  });
  it('une offre sans terme reconnu garde un score de base', () => {
    expect(analyse('Poste à pourvoir').base).toBe(40);
    expect(matchScore(90, [0, 1, 2])).toBe(96);
  });
  it('le score du CV monte avec les compétences', () => {
    expect(score({ ...demoCv, skills: '' }).total).toBeLessThan(score(demoCv).total);
  });
  it('commente une réponse d’entretien', () => {
    expect(feedback('Je réponds.').map((f) => f[0])).toEqual([false, false, true, false]);
    expect(formatTime(75)).toBe('01:15');
  });
});

describe('lettres et candidatures', () => {
  it('écrit une lettre plus longue en version complète', () => {
    const values = { company: 'Acme', role: 'Designer', who: '', why: 'votre produit.' };
    const short = writeLetter(values, 'sobre', 'courte');
    expect(short).toContain('Madame, Monsieur,');
    expect(short).toContain('c’est votre produit.');
    expect(countWords(writeLetter(values, 'sobre', 'complete'))).toBeGreaterThan(countWords(short));
  });
  it('compte l’entonnoir en cumulé', () => {
    expect([1, 2, 3, 4].map((lane) => countReached(DEMO_JOBS, lane))).toEqual([12, 7, 4, 1]);
  });
});
