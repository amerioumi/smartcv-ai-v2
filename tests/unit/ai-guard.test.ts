/* Garde-fous de l'IA : rien d'inventé, et pas de donnée d'identité envoyée. */
import { describe, expect, it } from 'vitest';
import { demoCv } from '../../src/features/demo/data';
import { escalations, inventions, onlyKnownSkills, onlySpelling } from '../../src/server/ai/guard';
import { factsOf, profileOf, scrubber } from '../../src/server/ai/redact';
import { TASKS } from '../../src/server/ai/tasks';

const profile = profileOf(demoCv);
const source = factsOf(profile);

describe('rien d’inventé', () => {
  it('accepte une reformulation fidèle', () => {
    expect(inventions('Refonte du parcours d’inscription de l’application mobile.', source)).toEqual([]);
  });
  it.each([
    ['un chiffre', 'Refonte du parcours d’inscription, avec 30 % d’abandons en moins', '30'],
    ['un outil', 'Refonte du parcours d’inscription sur Kubernetes', 'Kubernetes'],
    ['un employeur', 'Refonte du parcours d’inscription pour Lumina', 'Lumina'],
    ['un diplôme', 'Refonte menée après un doctorat en design', 'doctorat'],
    ['un rang', 'Refonte menée en tant que responsable du parcours', 'responsable'],
  ])('relève %s absent du CV', (_, text, expected) => {
    expect(inventions(text, source).join(' ').toLowerCase()).toContain(expected.toLowerCase());
  });
  it('n’accepte aucune compétence ajoutée', () => {
    expect(onlyKnownSkills('Figma, Prototypage', demoCv.skills)).toBe(true);
    expect(onlyKnownSkills('Figma, Webflow', demoCv.skills)).toBe(false);
  });
  it('écarte les propositions inventées et garde le texte d’origine du CV', () => {
    const out = TASKS.improve.finish({ suggestions: [
      { target: 'bullet', experience: 0, line: 0, after: 'Refonte du parcours d’inscription pour l’application mobile', reason: 'Plus fluide.' },
      { target: 'bullet', experience: 0, line: 1, after: 'Design system adopté par 40 développeurs', reason: 'Chiffré.' },
      { target: 'bullet', experience: 9, line: 0, after: 'Hors du CV', reason: '' },
      { target: 'skills', experience: null, line: null, after: 'Figma, Python', reason: '' },
    ] }, { profile });
    expect(out.suggestions.map((s) => [s.id, s.before])).toEqual([['bullet:0:0', profile.experiences[0]!.bullets[0]]]);
    expect(out.rejected).toBe(2);
  });
  it('retire d’une lettre les phrases qui affirment plus que le CV', () => {
    const input = { profile, company: 'Studio Lumen', role: 'Product Designer', why: '', tone: 'sobre' as const, length: 'courte' as const, offer: '' };
    const out = TASKS.letter.finish({ paragraphs: ['Votre offre de Product Designer chez Studio Lumen m’intéresse. J’ai dix ans d’expérience sur Webflow et Kubernetes.'] }, input);
    expect(out).toEqual({ body: 'Votre offre de Product Designer chez Studio Lumen m’intéresse.', removed: 1 });
  });
});

describe('rien de gonflé', () => {
  const role = 'Assistante marketing';
  it.each([
    ['Participé à l’organisation du salon', 'Organisation du salon'],
    ['Participé à l’organisation du salon', 'Pilotage de l’organisation du salon'],
    ['Aide à la préparation des campagnes', 'Préparation des campagnes'],
    ['Suivi des commandes', 'Gestion des commandes'],
    ['Suivi des commandes', 'Responsable du suivi des commandes'],
    ['Suivi des commandes', 'Suivi des commandes en autonomie'],
    ['Suivi des commandes', 'Suivi efficace des commandes'],
    ['Suivi des commandes', 'Optimisation du suivi des commandes'],
    ['Suivi des commandes', 'Supervision du suivi des commandes'],
    ['Rédaction de la newsletter', 'Conception et rédaction de la newsletter'],
    ['Rédaction de la newsletter', 'Rédaction de l’intégralité de la newsletter'],
    ['Travail avec les commerciaux', 'Coordination des commerciaux'],
    ['Stagiaire : relance des clients', 'Relance des clients'],
  ])('refuse « %s » → « %s »', (before, after) => {
    expect(escalations(after, `${before}\n${role}`, before)).not.toEqual([]);
  });
  it.each([
    ['j’ai participé à l’organisation du salon', 'Participation à l’organisation du salon'],
    ['Suivi des commandes', 'Suivi des commandes clients'],
    ['Mise en place d’un tableau de suivi', 'Mise en place d’un tableau de suivi partagé'],
    ['Responsable de la newsletter', 'Responsable de la rédaction de la newsletter'],
    ['Gérer les stocks', 'Gestion des stocks'],
  ])('accepte « %s » → « %s »', (before, after) => {
    expect(escalations(after, `${before}\n${role}`, before)).toEqual([]);
  });
  it('ne reporte pas sur une ligne le rôle tenu ailleurs dans le CV', () => {
    const cv = { ...profile, experiences: [{ role: 'Chef de projet', company: 'A', period: '', bullets: ['Pilotage de l’équipe'] }, { role: 'Vendeur', company: 'B', period: '', bullets: ['Accueil des clients'] }] };
    const out = TASKS.improve.finish({ suggestions: [{ target: 'bullet', experience: 1, line: 0, after: 'Pilotage de l’accueil des clients', reason: '' }] }, { profile: cv });
    expect(out).toEqual({ suggestions: [], rejected: 1, why: ['fact'] });
  });
  it('limite la correction à l’orthographe', () => {
    expect(onlySpelling('J’ai géré les réseaux sociaux de l’agence.', 'j’ai gerer les reseau social de l’agence')).toBe(true);
    expect(onlySpelling('J’ai piloté les réseaux sociaux de l’agence.', 'j’ai aidé aux reseaux sociaux de l’agence')).toBe(false);
  });
  it('retire d’un retour d’entretien une reformulation qui embellit', () => {
    const input = { role: 'Vendeuse', question: 'Une réussite ?', answer: 'J’ai aidé à réorganiser le rayon.' };
    const raw = { strengths: [], improvements: [], note: 3, suggestion: 'J’ai piloté la réorganisation du rayon.' };
    expect(TASKS.feedback.finish(raw, input).suggestion).toBe('');
    expect(TASKS.feedback.finish({ ...raw, suggestion: 'J’ai aidé à réorganiser le rayon, ce qui a permis [le résultat].' }, input).suggestion).toContain('[le résultat]');
  });
});

describe('données transmises', () => {
  it('ne contient ni nom, ni adresse, ni téléphone, ni ville, ni établissement', () => {
    const sent = JSON.stringify(profileOf({ ...demoCv, summary: `${demoCv.name} — joignable au 06 12 34 56 78, ${demoCv.email}, linkedin.com/in/camille. ${demoCv.summary}` }));
    for (const secret of ['Camille', 'Durand', demoCv.email, '06 12', 'linkedin', demoCv.city, demoCv.education[0]!.school]) expect(sent).not.toContain(secret);
  });
  it('ne masque pas les dates', () => {
    expect(scrubber('Ana Li')('De 2019 - 2023, 12 000 dossiers')).toBe('De 2019 - 2023, 12 000 dossiers');
  });
});

describe('reformulation légitime ou ajout factuel', () => {
  const cv = 'Assistante marketing. Vendeuse à la Librairie des Quais. Accueil et conseil des clients. Excel, Canva.';
  it('accepte de développer ses propres compétences', () => {
    expect(escalations('Je cherche un poste pour développer mes compétences en marketing.', cv, 'Jeune diplômée')).toEqual([]);
    expect(escalations('Je souhaite développer ma polyvalence.', cv, 'Jeune diplômée')).toEqual([]);
  });
  it('refuse toujours de lui prêter un développement, un niveau ou une direction', () => {
    expect(escalations('J’ai développé une application mobile.', cv)).toContain('développement');
    expect(escalations('Je développe mes compétences et je maîtrise Canva.', cv)).toContain('niveau');
    expect(escalations('J’ai développé mon expertise et piloté la refonte.', cv)).toEqual(expect.arrayContaining(['niveau', 'pilotage']));
  });
  it('reconnaît « vente » dans « vendeuse », mais pas hors d’un métier de vente', () => {
    expect(inventions('Une première expérience en vente.', cv)).toEqual([]);
    expect(inventions('Une première expérience en vente.', 'Assistante marketing. Excel, Canva.')).toContain('vente');
  });
  it('relève toujours un chiffre ou un outil, même dans une phrase légitime', () => {
    expect(inventions('Vendeuse pendant 3 ans, à l’aise avec Photoshop.', cv).join(' ')).toMatch(/3.*Photoshop|Photoshop.*3/);
  });
});

describe('faux positifs corrigés, protections intactes', () => {
  const cv = 'Développeur web. Node.js, TypeScript, PostgreSQL. BUT informatique, 2017 – 2020.';
  it('admet un diplôme déjà au CV, pas un diplôme nouveau', () => {
    expect(inventions('Diplômé d’un BUT informatique (2017 – 2020).', cv)).toEqual([]);
    expect(inventions('Diplômé d’une licence en gestion.', cv).join(' ')).toMatch(/Diplômé/);
    expect(inventions('Diplômé d’un BUT informatique reconnu.', cv).join(' ')).toMatch(/Diplômé/);
    expect(inventions('Diplômé.', cv).join(' ')).toMatch(/Diplômé/);
  });
  it('reconnaît Node.js sous « Node », sans confondre Java et JavaScript', () => {
    expect(inventions('Pratique de Node.js, TypeScript et PostgreSQL.', cv)).toEqual([]);
    expect(inventions('Pratique de Java.', 'Développeur web. JavaScript.')).toContain('Java');
  });
  it('lit « à compléter » comme une consigne, et « projet complet » comme une exagération', () => {
    expect(escalations('Voici une trame à compléter avec vos éléments [précisez].', cv, 'Je corrigeais des lenteurs')).toEqual([]);
    expect(escalations('J’ai mené le projet de manière complète.', cv)).toContain('totalité');
    expect(escalations('Un projet complet de bout en bout.', cv)).toContain('totalité');
  });
});
