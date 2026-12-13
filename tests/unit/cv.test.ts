/* Pagination, validation et règles des CV : sans base ni navigateur. */
import { describe, expect, it } from 'vitest';
import { advice } from '../../src/features/cv/advice';
import { layoutOf } from '../../src/features/cv/model';
import { mergeColumns, paginate } from '../../src/features/cv/paginate';
import { ago } from '../../src/features/cv/time';
import { cvSchema, docName, LIMITS } from '../../src/features/cv/validation';
import { demoCv } from '../../src/features/demo/data';

const block = (key: string, top: number, height: number) => ({ key, top, bottom: top + height });

describe('pagination', () => {
  it('garde une seule page tant que tout tient', () => {
    expect(paginate([block('a', 56, 500), block('b', 560, 500)], 56, 56)).toEqual([['a', 'b']]);
  });

  it('déplace un bloc entier à la page suivante sans le couper, et reprend en haut', () => {
    const blocks = [block('a', 56, 600), block('b', 660, 600), block('c', 1270, 300), block('d', 1580, 300)];
    expect(paginate(blocks, 56, 56)).toEqual([['a'], ['b', 'c'], ['d']]);
  });

  it('ne perd ni ne répète aucun bloc', () => {
    const blocks = Array.from({ length: 200 }, (_, i) => block(`b${i}`, 56 + i * 37, 30));
    const pages = paginate(blocks, 56, 56);
    expect(pages.length).toBeGreaterThan(5);
    expect(pages.flat()).toEqual(blocks.map((b) => b.key));
  });

  it('laisse seul sur sa page un bloc plus haut qu’une page, sans boucler', () => {
    expect(paginate([block('a', 56, 100), block('geant', 160, 3000), block('c', 3170, 50)], 56, 56)).toEqual([['a'], ['geant'], ['c']]);
  });

  it('réunit les colonnes page par page', () => {
    expect(mergeColumns([[['nom']], [['p1'], ['p2']]])).toEqual([['nom', 'p1'], ['p2']]);
    expect(mergeColumns([[[]]])).toEqual([[]]);
  });
});

describe('contenu d’un CV', () => {
  it('garde les accents, les symboles et les autres alphabets', () => {
    const text = 'Élève à l’École — « cœur » : 50 € ≥ 3 % · Ærø, Łódź, 東京, مرحبا 🚀';
    expect(cvSchema.parse({ ...demoCv, summary: text }).summary).toBe(text);
  });

  it('retire les caractères de contrôle, qui abîmeraient les fichiers exportés', () => {
    expect(cvSchema.parse({ ...demoCv, summary: 'a\u0000b\u000Bc\r\nd' }).summary).toBe('abc\nd');
  });

  it('refuse ce qui dépasse les limites', () => {
    expect(cvSchema.safeParse({ ...demoCv, summary: 'x'.repeat(LIMITS.summary + 1) }).success).toBe(false);
    expect(cvSchema.safeParse({ ...demoCv, experiences: Array(LIMITS.experiences + 1).fill(demoCv.experiences[0]) }).success).toBe(false);
    expect(docName.safeParse('   ').success).toBe(false);
  });

  it('ne conserve aucun champ inconnu', () => {
    expect(cvSchema.parse({ ...demoCv, intrus: 'x' })).not.toHaveProperty('intrus');
  });
});

describe('règles', () => {
  it('conseille sans rien écrire à la place de la personne', () => {
    const tips = advice(demoCv);
    expect(tips.map((t) => t.id)).toEqual(['profil', 'chiffres', 'competences']);
    expect(tips.every((t) => !/\d+ %/.test(t.text))).toBe(true);
  });

  it('dit l’ancienneté d’une modification', () => {
    const now = Date.parse('2026-12-13T12:00:00Z');
    const before = (minutes: number) => ago(new Date(now - minutes * 60_000), now);
    expect([0, 5, 130, 1500, 4400].map(before)).toEqual(['à l’instant', 'il y a 5 min', 'il y a 2 h', 'hier', 'il y a 3 jours']);
    expect(ago('2025-01-02T10:00:00Z', now)).toBe('le 2 janvier 2025');
  });

  it('associe chaque modèle à son gabarit', () => {
    expect(layoutOf('lateral')).toEqual({ template: 'lateral' });
    expect(layoutOf('bandeau')).toEqual({ template: 'colonne', variant: 'bandeau' });
  });
});
