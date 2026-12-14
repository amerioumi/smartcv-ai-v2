import { describe, expect, it } from 'vitest';
import { rules, scores, type Subject } from '../../src/features/ats/engine';
import { contains, matchOffer, offerTerms } from '../../src/features/ats/keywords';
import { buildReport, cvParts } from '../../src/features/ats/report';
import { demoCv } from '../../src/features/demo/data';
import type { Extraction } from '../../src/features/import/types';

const textOf = (cv = demoCv) => [cv.name, cv.title, cv.email, cv.phone, cv.city, 'Profil', cv.summary, 'Expériences', ...cv.experiences.flatMap((x) => [x.role, x.period, x.company, ...x.bullets.split('\n')]), 'Formation', ...cv.education.flatMap((x) => [x.degree, x.period, x.school]), 'Compétences', cv.skills];
const file = (over: Partial<Extraction> = {}): Extraction => ({ kind: 'pdf', pages: 1, lines: textOf().map((text) => ({ text })), margins: [], columns: false, tables: 0, textboxes: 0, images: 0, ...over });
const subject = (over: Partial<Subject> = {}): Subject => ({ file: file(), cv: demoCv, headings: ['summary', 'experiences', 'education', 'skills'], own: { model: 'colonne', photo: false }, ...over });
const status = (s: Subject, id: string) => rules(s).find((r) => r.id === id)?.status;

describe('moteur d’analyse', () => {
  it('donne tous les points techniques à un CV simple et complet', () => {
    const result = scores(rules(subject()));
    expect(result.technical).toBe(100);
    expect(result.content).toBeLessThan(100);
  });
  it('signale colonnes, photo, contenu manquant et fichier illisible', () => {
    expect(status(subject({ own: { model: 'lateral', photo: true } }), 'colonnes')).toBe('warn');
    expect(status(subject({ own: { model: 'colonne', photo: true } }), 'images')).toBe('warn');
    expect(status(subject({ file: file({ lines: [{ text: 'Camille Durand' }] }) }), 'complet')).toBe('fail');
    const scanned = subject({ own: undefined, file: file({ lines: [], images: 1 }) });
    expect(status(scanned, 'texte')).toBe('fail');
    expect(scores(rules(scanned)).technical).toBeLessThanOrEqual(20);
    const hidden = subject({ own: undefined, file: file({ kind: 'docx', pages: null, margins: [demoCv.email], lines: textOf().filter((t) => t !== demoCv.email).map((text) => ({ text })), textboxes: 2 }) });
    expect([status(hidden, 'entete'), status(hidden, 'tableaux')]).toEqual(['fail', 'fail']);
  });
  it('ne compte ni une année comme un résultat, ni deux fois la note', () => {
    const cv = { ...demoCv, experiences: [{ role: 'A', company: 'B', period: '2020', bullets: 'Projet lancé en 2021' }] };
    expect(status(subject({ cv }), 'chiffres')).toBe('fail');
    for (const r of rules(subject())) expect(r.weight).toBeGreaterThan(0);
  });
});

const OFFER = `Designer produit confirmé
Nous cherchons une personne pour notre application.
Votre profil
Vous maîtrisez Figma et le prototypage. Une expérience des tests utilisateurs et de l’accessibilité est requise.
Connaissance de Jira appréciée.`;

describe('adéquation à une offre', () => {
  it('relève les termes de l’annonce et dit où ils sont dans le CV', () => {
    const terms = offerTerms(OFFER).map((t) => t.term.toLowerCase());
    for (const expected of ['figma', 'prototypage', 'tests utilisateurs', 'accessibilité', 'jira']) expect(terms).toContain(expected);
    const match = matchOffer(OFFER, cvParts(demoCv))!;
    const by = Object.fromEntries(match.terms.map((t) => [t.term.toLowerCase(), t.found]));
    expect(by.figma).toEqual(['Compétences']);
    expect(by['accessibilité']).toEqual([]);
    expect(match.score).toBeGreaterThan(0);
    expect(match.score).toBeLessThan(100);
  });
  it('permet d’écarter un terme et ne donne pas de note à une annonce trop courte', () => {
    const before = matchOffer(OFFER, cvParts(demoCv))!;
    const after = matchOffer(OFFER, cvParts(demoCv), ['Jira'])!;
    expect(after.score!).toBeGreaterThan(before.score!);
    expect(after.terms.find((t) => t.term === 'Jira')!.ignored).toBe(true);
    expect(matchOffer('Bonjour', cvParts(demoCv))!.score).toBeNull();
    expect(matchOffer('  ', cvParts(demoCv))).toBeNull();
  });
  it('rapproche pluriels, accents et variantes sans confondre des mots voisins', () => {
    expect(contains('Encadrement d’équipe', 'management d’équipe')).toBe(true);
    expect(contains('Tableaux de bord et budgets', 'budget')).toBe(true);
    expect(contains('Javascript', 'java')).toBe(false);
  });
  it('garde la note technique indépendante de l’offre', () => {
    expect(buildReport(subject(), OFFER).technical).toBe(buildReport(subject()).technical);
  });
});
