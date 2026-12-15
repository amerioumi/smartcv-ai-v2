/* Correction d'orthographe : tous les champs du CV, un contrôle fait pour elle, des messages justes.
   Cas d'origine : « Charger de projet digital » et « aujourdoui » n'étaient pas corrigés, et l'écran disait « rien à changer ». */
import { describe, expect, it } from 'vitest';
import { applySuggestion } from '../../src/features/ai/apply';
import { emptyNotice, rejectedNotice } from '../../src/features/ai/notice';
import type { Suggestion } from '../../src/features/ai/types';
import type { Cv } from '../../src/features/cv/model';
import { spellingProblems } from '../../src/server/ai/guard';
import { profileOf } from '../../src/server/ai/redact';
import { reviewSuggestions, TASKS } from '../../src/server/ai/tasks';

/* Un CV fictif avec une faute dans chaque champ. */
const faulty: Cv = {
  name: 'Nora Fabre', title: 'Chargee de projet digital', email: 'nora@example.com', phone: '06 00 00 00 03', city: 'Rennes',
  summary: 'Je cherche a évoluer vers un poste de responsable marketing digital.',
  experiences: [
    { role: 'Charger de projet digital', company: 'Atelier Horizon', period: '2022 – aujourdoui', bullets: 'gestion des réseaux sociaux et des newsletter\nj ai aidé a la mise place du site' },
    { role: 'Assistante communication', company: 'Maison Terroir', period: '2019 – 2022', bullets: 'Rédaction d’articles de blog' },
  ],
  education: [{ degree: 'Master Comunication et maketing digital', school: 'Université (fictive)', period: '2017 – 2019' }],
  skills: 'Worpress, Google Analitycs, Excell',
  languages: 'Francais (langue maternelle)\nAnglais (C1)',
  certifications: 'Certificat Google Analitycs',
  extras: [{ title: 'Centres d interet', text: 'Photographie, randonée' }],
};
const profile = profileOf(faulty);
const fix = (target: string, experience: number | null, line: number | null, after: string) => ({ target, experience, line, after, reason: 'Orthographe.' });
const ALL = {
  suggestions: [
    fix('title', null, null, 'Chargée de projet digital'),
    fix('summary', null, null, 'Je cherche à évoluer vers un poste de responsable marketing digital.'),
    fix('role', 0, null, 'Chargée de projet digital'),
    fix('period', 0, null, '2022 – aujourd’hui'),
    fix('bullet', 0, 0, 'Gestion des réseaux sociaux et des newsletters.'),
    fix('bullet', 0, 1, 'J’ai aidé à la mise en place du site.'),
    fix('degree', 0, null, 'Master Communication et marketing digital'),
    fix('skills', null, null, 'WordPress, Google Analytics, Excel'),
    fix('languages', null, null, 'Français (langue maternelle)\nAnglais (C1)'),
    fix('certifications', null, null, 'Certificat Google Analytics'),
    fix('extraTitle', 0, null, 'Centres d’intérêt'),
    fix('extraText', 0, null, 'Photographie, randonnée'),
    /* Sans faute : renvoyés à tort par un modèle, ils ne sont ni proposés ni comptés comme rejets. */
    fix('role', 1, null, 'Assistante communication'),
    fix('eduPeriod', 0, null, '2017 – 2019'),
    fix('bullet', 1, 0, 'Rédaction d’articles de blog'),
  ],
};

describe('la correction relit tous les champs du CV', () => {
  const { kept, dropped } = reviewSuggestions(ALL, profile, true);
  it('retient une correction pour chacun des douze champs fautifs, sans rien rejeter', () => {
    expect(dropped).toEqual([]);
    expect(kept.map((s) => s.target).sort()).toEqual(['bullet', 'bullet', 'certifications', 'degree', 'extraText', 'extraTitle', 'languages', 'period', 'role', 'skills', 'summary', 'title']);
  });
  it('reporte chaque correction acceptée dans le bon champ, et seulement celui-là', () => {
    let cv = faulty;
    for (const s of kept) cv = applySuggestion(cv, s, s.after) ?? cv;
    expect(cv.title).toBe('Chargée de projet digital');
    expect(cv.summary).toContain('à évoluer');
    expect(cv.experiences[0]).toMatchObject({ role: 'Chargée de projet digital', company: 'Atelier Horizon', period: '2022 – aujourd’hui' });
    expect(cv.experiences[0]!.bullets).toBe('Gestion des réseaux sociaux et des newsletters.\nJ’ai aidé à la mise en place du site.');
    expect(cv.experiences[1]).toEqual(faulty.experiences[1]);
    expect(cv.education[0]).toMatchObject({ degree: 'Master Communication et marketing digital', school: 'Université (fictive)' });
    expect(cv.skills).toBe('WordPress, Google Analytics, Excel');
    expect(cv.languages).toBe('Français (langue maternelle)\nAnglais (C1)');
    expect(cv.certifications).toBe('Certificat Google Analytics');
    expect(cv.extras).toEqual([{ title: 'Centres d’intérêt', text: 'Photographie, randonnée' }]);
    expect([cv.name, cv.email, cv.phone, cv.city]).toEqual([faulty.name, faulty.email, faulty.phone, faulty.city]);
  });
  it('n’écrase jamais une saisie plus récente que la proposition', () => {
    const role = kept.find((s) => s.target === 'role')!;
    const edited = { ...faulty, experiences: [{ ...faulty.experiences[0]!, role: 'Cheffe de projet' }, faulty.experiences[1]!] };
    expect(applySuggestion(edited, role, role.after)).toBeNull();
  });
  it('lit le CV tel qu’il est enregistré : une correction déjà faite ne revient pas', () => {
    const done = applySuggestion(faulty, kept.find((s) => s.target === 'period') as Suggestion, '2022 – aujourd’hui')!;
    const again = reviewSuggestions(ALL, profileOf(done), true);
    expect(again.kept.map((s) => s.target)).not.toContain('period');
  });
});

describe('le cas d’origine', () => {
  /* La réponse brute du modèle ce jour-là : titre et puces déjà corrects, et un « et » changé en « à » dans le résumé. */
  const incident = {
    suggestions: [
      fix('title', null, null, 'Chargée de projet digital'),
      fix('summary', null, null, 'Je cherche à évoluer vers un poste de responsable marketing digital, qui relient une marque à ses clients.'),
    ],
  };
  const cv: Cv = { ...faulty, title: 'Chargée de projet digital', summary: 'Je cherche à évoluer vers un poste de responsable marketing digital, qui relient une marque et ses clients.' };
  it('écarte la reformulation du résumé pour ce qu’elle est : une réécriture, pas une faute', () => {
    const { kept, dropped } = reviewSuggestions(incident, profileOf(cv), true);
    expect(kept).toEqual([]);
    expect(dropped).toHaveLength(1);
    expect(dropped[0]).toMatchObject({ target: 'summary', kind: 'rewrite' });
  });
  it('ne dit plus « rien à changer » quand le contrôle a écarté quelque chose', () => {
    const { kept, dropped } = reviewSuggestions(incident, profileOf(cv), true);
    const result = { suggestions: kept, rejected: dropped.length, why: ['rewrite' as const] };
    expect(rejectedNotice(result)).toMatch(/1 proposition\(s\) écartée\(s\).*au-delà de l’orthographe/);
    expect(emptyNotice(result, 'correct')).not.toMatch(/rien à changer/i);
    expect(emptyNotice(result, 'correct')).toMatch(/Aucune proposition utilisable/);
  });
  it('dit ce qui a été relu quand il n’y a vraiment aucune faute', () => {
    expect(emptyNotice({ rejected: 0 }, 'correct')).toMatch(/Aucune faute trouvée dans le titre, le résumé, les expériences, les formations, les compétences, les langues et les certifications/);
    expect(rejectedNotice({ rejected: 0, why: [] })).toBeNull();
  });
  it('propose bien ce que le modèle avait omis, faute de champ où le mettre', () => {
    const { kept } = reviewSuggestions({ suggestions: [fix('role', 0, null, 'Chargée de projet digital'), fix('period', 0, null, '2022 – aujourd’hui')] }, profile, true);
    expect(kept.map((s) => [s.target, s.before, s.after])).toEqual([
      ['role', 'Charger de projet digital', 'Chargée de projet digital'],
      ['period', '2022 – aujourdoui', '2022 – aujourd’hui'],
    ]);
  });
});

describe('fautes corrigées (acceptées)', () => {
  it.each([
    ['accents manquants', 'ete a lecole des beaux arts, a Montreal', 'été à l’école des beaux-arts, à Montréal'],
    ['accent et verbe', 'Je cherche a evoluer', 'Je cherche à évoluer'],
    ['lettres inversées', 'recehrche et organiastion', 'recherche et organisation'],
    ['lettre oubliée', 'developement web et maketing', 'développement web et marketing'],
    ['lettre en trop', 'responssable du reseaux', 'responsable du réseau'],
    ['faute de frappe, titre', 'Responsble marketing', 'Responsable marketing'],
    ['conjugaison, participe', 'j’ai participer a l’organisation', 'J’ai participé à l’organisation'],
    ['conjugaison, passé simple et présent', 'Il a prit la parole et finit le projet', 'Il a pris la parole et fini le projet'],
    ['conjugaison, pluriel du verbe', 'les équipes organise des salons', 'Les équipes organisent des salons'],
    ['accord du nom', 'des newsletter mensuel', 'des newsletters mensuelles'],
    ['accord de l’adjectif', 'les client satisfait', 'les clients satisfaits'],
    ['accord du genre', 'elle est diplomé', 'elle est diplômée'],
    ['intitulé au féminin', 'Charger de projet digital', 'Chargée de projet digital'],
    ['apostrophe oubliée', 'aujourdhui, jusqua demain', 'aujourd’hui, jusqu’à demain'],
    ['apostrophe séparée', 'l equipe et d autres', 'l’équipe et d’autres'],
    ['faute dans une période', '2022 – aujourdoui', '2022 – aujourd’hui'],
    ['ponctuation et espaces', 'Bonjour ,je suis ici  !', 'Bonjour, je suis ici !'],
    ['majuscule et point', 'mise a jour du site', 'Mise à jour du site.'],
    ['mot coupé à tort', 'afin de reussir a fin de mois', 'afin de réussir afin de mois'],
    ['mots collés à tort', 'parceque cest utile', 'parce que c’est utile'],
    ['mot-outil oublié', 'la mise place du site', 'la mise en place du site'],
    ['mot répété', 'le le parcours', 'le parcours'],
    ['compétences mal écrites', 'Worpress, Google Analitycs, Excell', 'WordPress, Google Analytics, Excel'],
    ['langue sans niveau changé', 'Francais (langue maternelle)\nAnglais (C1)', 'Français (langue maternelle)\nAnglais (C1)'],
    ['formation', 'Master Comunication et maketing digital', 'Master Communication et marketing digital'],
  ])('%s', (_, before, after) => {
    expect(spellingProblems(after, before)).toEqual([]);
  });
});

describe('ce qu’une correction ne peut jamais faire (refusé)', () => {
  it.each([
    ['ajouter un mot', 'des newsletters', 'des newsletters Mailchimp'],
    ['ajouter un qualificatif', 'Gestion de projet', 'Gestion de projet autonome'],
    ['ajouter un outil', 'Excel, Canva', 'Excel, Canva, Photoshop'],
    ['retirer un mot de sens', 'Gestion de projet web', 'Gestion de projet'],
    ['changer un chiffre', '3 événements clients par an', '5 événements clients par an'],
    ['changer un niveau', 'Anglais (B1)', 'Anglais (B2)'],
    ['changer une année', '2022 – aujourd’hui', '2021 – aujourd’hui'],
    ['remplacer par un synonyme', 'j’ai aidé à la rédaction', 'j’ai contribué à la rédaction'],
    ['grandir le rôle', 'j’ai aidé à la rédaction', 'j’ai piloté la rédaction'],
    ['changer de titre', 'Assistante marketing', 'Responsable marketing'],
    ['junior en senior', 'Développeur junior', 'Développeur senior'],
    ['stagiaire en responsable', 'Stagiaire communication', 'Responsable communication'],
    ['reformuler', 'Je cherche à évoluer vers un poste', 'Je souhaite évoluer vers un poste'],
    ['remplacer un mot-outil', 'une marque et ses clients', 'une marque à ses clients'],
    ['ajouter une phrase', 'Chargée de projet digital', 'Chargée de projet digital, expérience internationale confirmée'],
    ['inventer un diplôme', 'Licence marketing', 'Master marketing'],
  ])('%s', (_, before, after) => {
    expect(spellingProblems(after, before).length).toBeGreaterThan(0);
  });
  it('accepte une faute d’une lettre sur un titre, pas un titre voisin', () => {
    expect(spellingProblems('Responsable', 'Responsble')).toEqual([]);
    expect(spellingProblems('Directeur', 'Responsable')).not.toEqual([]);
  });
  it('conserve les coordonnées masquées et refuse les champs réservés hors correction', () => {
    const masked = reviewSuggestions({ suggestions: [fix('summary', null, null, 'Joignable au 06 00 00 00 03 pour échanger')] }, profileOf({ ...faulty, summary: 'Joignable au 06 00 00 00 03 pour echanger' }), true);
    expect(masked.dropped[0]).toMatchObject({ kind: 'other' });
    const rewrite = reviewSuggestions({ suggestions: [fix('role', 0, null, 'Cheffe de projet digital')] }, profile, false);
    expect(rewrite.dropped[0]).toMatchObject({ kind: 'other', reasons: ['champ réservé à la correction d’orthographe'] });
  });
});

describe('le simulateur relit les mêmes champs', () => {
  it('corrige les accents et l’apostrophe partout, y compris intitulés, périodes, formations, langues et rubriques', () => {
    const cv: Cv = {
      ...faulty, title: 'Designer experience', summary: 'Une equipe de creation',
      experiences: [{ role: 'Chargee de creation', company: 'X', period: '2022 – aujourdhui', bullets: 'gerer le reseau' }],
      education: [{ degree: 'Master creation', school: 'Y', period: '2018 – 2020' }],
      skills: 'Gestion de reseau', languages: 'Francais', certifications: 'Certificat creation', extras: [{ title: 'Experience', text: 'equipe' }],
    };
    const raw = TASKS.correct.simulate({ profile: profileOf(cv) });
    const out = TASKS.correct.finish(raw, { profile: profileOf(cv) }) as { suggestions: Suggestion[]; rejected: number };
    expect(out.rejected).toBe(0);
    expect(new Set(out.suggestions.map((s) => s.target))).toEqual(new Set(['summary', 'title', 'skills', 'languages', 'certifications', 'role', 'period', 'degree', 'extraTitle', 'extraText', 'bullet']));
    expect(out.suggestions.find((s) => s.target === 'period')!.after).toBe('2022 – aujourd’hui');
  });
});
