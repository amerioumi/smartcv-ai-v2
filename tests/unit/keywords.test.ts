/* Reconnaissance des mots-clés d'une annonce : outils, acronymes, expressions composées et pièges. */
import { describe, expect, it } from 'vitest';
import { contains, offerTerms } from '../../src/features/ats/keywords';
import { LEXICON } from '../../src/features/ats/lexicon';

const terms = (offer: string) => offerTerms(offer).map((t) => t.term);
const lower = (offer: string) => terms(offer).map((t) => t.toLowerCase());

describe('mots-clés d’une annonce', () => {
  it('relève les logiciels, même absents du lexique', () => {
    expect(lower('Maîtrise de Figma, Jira et Webflow.')).toEqual(expect.arrayContaining(['figma', 'jira', 'webflow']));
    expect(terms('Vous maîtrisez Power Automate, Zapier et Silae.')).toEqual(expect.arrayContaining(['Power Automate', 'Zapier', 'Silae']));
    expect(terms('Environnement technique : Kotlin, ArgoCD, Grafana / Prometheus.')).toEqual(expect.arrayContaining(['Kotlin', 'ArgoCD', 'Grafana', 'Prometheus']));
  });
  it('relève les acronymes et les noms à symboles', () => {
    expect(terms('Connaissance du RGPD, de la norme ISO 27001 et des outils BIM.')).toEqual(expect.arrayContaining(['RGPD', 'ISO 27001', 'BIM']));
    expect(lower('Développement en C#, C++, .NET et Node.js avec une chaîne CI/CD.')).toEqual(expect.arrayContaining(['c#', 'c++', '.net', 'node.js', 'ci/cd']));
  });
  it('garde les expressions composées entières', () => {
    const found = lower('Gestion de la relation client, rapprochements bancaires, React Native et clôture mensuelle.');
    expect(found).toEqual(expect.arrayContaining(['gestion de la relation client', 'rapprochements bancaires', 'react native', 'clôture mensuelle']));
    expect(found).not.toContain('react');
    expect(found).not.toContain('relation client');
  });
  it('n’invente pas de logiciel à partir de mots courants', () => {
    expect(lower('Des notions de comptabilité. Salaire net attractif, CDI à Lyon, H/F. Vous êtes rigoureux.')).not.toEqual(expect.arrayContaining(['notion']));
    for (const noise of ['notion', '.net', 'cdi', 'h/f', 'lyon', 'vous', 'salaire']) expect(lower('Des notions de comptabilité. Salaire net attractif, CDI à Lyon, H/F. Vous êtes rigoureux.')).not.toContain(noise);
  });
  it('retrouve les écritures équivalentes dans le CV', () => {
    expect(contains('Gestion de la relation client', 'CRM')).toBe(true);
    expect(contains('Référencement naturel', 'SEO')).toBe(true);
    expect(contains('Amazon Web Services', 'AWS')).toBe(true);
    expect(contains('Salaire net', '.NET')).toBe(false);
  });
  it('n’a pas deux entrées pour la même écriture', () => {
    const all = LEXICON.flat();
    expect(all.filter((v, i) => all.indexOf(v) !== i)).toEqual([]);
  });
});
