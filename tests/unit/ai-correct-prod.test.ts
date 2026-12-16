/* Cas réel constaté en production (16 décembre 2026, Claude Haiku 5.5) : la correction proposée était bonne, mais le contrôle
   l'écartait tout entière. Deux causes : « d'expérience » lu comme un mot inconnu, et un numéro de ligne décalé d'un cran par le modèle. */
import { describe, expect, it } from 'vitest';
import type { Cv } from '../../src/features/cv/model';
import { spellingProblems } from '../../src/server/ai/guard';
import { profileOf } from '../../src/server/ai/redact';
import { reviewSuggestions } from '../../src/server/ai/tasks';

const cv: Cv = {
  name: 'Camille Durand', title: 'Chef de projet digital', email: 'camille.durand@example.com', phone: '06 00 00 00 00', city: 'Lyon',
  summary: 'Chef de projet digital avec 6 ans experience dans les sites web. Je cherche un poste ou je peux piloter des projets.',
  experiences: [
    { role: 'Chef de projet digital', company: 'Société Exemple', period: '2020 – 2024', bullets: 'Piloté la refonte de 12 sites web pour des clients PME\nSuivit le budget et les delais de chaque projet\nAnimé des reunions hebdomadaires avec une équipe de 5 personnes' },
    { role: 'Chargé de communication web', company: 'Agence Fictive', period: '2018 – 2020', bullets: 'Géré les réseaux sociaux de 4 clients\nRéduit le temps de publication de 30 %' },
  ],
  education: [{ degree: 'Master Management digital', school: 'Université Exemple', period: '2016 – 2018' }],
  skills: 'Gestion de projet, SEO, Méthode agile, Google Analytics', languages: 'Français (natif), Anglais (courant)',
};
const profile = profileOf(cv);
const fix = (target: string, experience: number | null, line: number | null, after: string) => ({ target, experience, line, after, reason: 'Orthographe.' });

describe('élisions', () => {
  it('« d’expérience » ajouté devant « experience » est une correction', () => {
    expect(spellingProblems('6 ans d’expérience', '6 ans experience')).toEqual([]);
    expect(spellingProblems('Je cherche un poste où je peux piloter', 'Je cherche un poste ou je peux piloter')).toEqual([]);
  });
  it('« aujourd’hui » et « j’ai » restent corrigeables', () => {
    expect(spellingProblems('2022 – aujourd’hui', '2022 – aujourdoui')).toEqual([]);
    expect(spellingProblems('J’ai aidé à la mise en place', 'j ai aidé a la mise place')).toEqual([]);
  });
  it('ne laisse toujours pas passer un mot ajouté', () => {
    expect(spellingProblems('6 ans d’expérience reconnue', '6 ans experience')).not.toEqual([]);
  });
});

describe('numéro de ligne décalé par le modèle', () => {
  it('rattache la correction à la bonne ligne quand elle est décalée d’un cran', () => {
    const { kept } = reviewSuggestions({ suggestions: [fix('bullet', 0, 3, 'Animé des réunions hebdomadaires avec une équipe de 5 personnes')] }, profile, true);
    expect(kept).toHaveLength(1);
    expect(kept[0]).toMatchObject({ target: 'bullet', experience: 0, line: 2 });
    expect(kept[0]!.before).toContain('reunions');
  });
  it('garde le numéro annoncé quand il est juste', () => {
    const { kept } = reviewSuggestions({ suggestions: [fix('bullet', 0, 2, 'Animé des réunions hebdomadaires avec une équipe de 5 personnes')] }, profile, true);
    expect(kept[0]).toMatchObject({ line: 2 });
  });
  it('ne rattache pas une phrase sans rapport à une autre ligne', () => {
    const { kept } = reviewSuggestions({ suggestions: [fix('bullet', 0, 1, 'Dirigé une équipe de cinquante ingénieurs en Asie')] }, profile, true);
    expect(kept).toHaveLength(0);
  });
  it('un ajout reste refusé même sur la ligne retrouvée', () => {
    const { kept, dropped } = reviewSuggestions({ suggestions: [fix('bullet', 0, 3, 'Animé des réunions hebdomadaires avec une équipe de 5 personnes et dirigé le comité')] }, profile, true);
    expect(kept).toHaveLength(0);
    expect(dropped.length).toBeGreaterThan(0);
  });
  it('le cas réel : le résumé est gardé, la ligne « Suivit… » reformulée reste écartée', () => {
    const raw = { suggestions: [
      fix('summary', null, null, 'Chef de projet digital avec 6 ans d’expérience dans les sites web. Je cherche un poste où je peux piloter des projets.'),
      fix('bullet', 0, 2, 'Suivi du budget et des délais de chaque projet'),
      fix('bullet', 0, 3, 'Animé des réunions hebdomadaires avec une équipe de 5 personnes'),
    ] };
    const { kept, dropped } = reviewSuggestions(raw, profile, true);
    expect(kept.map((k) => k.id)).toEqual(['summary::', 'bullet:0:2']);
    expect(dropped.map((d) => d.id)).toEqual(['bullet:0:1']);
  });
});
