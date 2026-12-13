/* Analyse de démonstration. Le moteur de règles remplacera ces valeurs en phase 4. */
import type { Cv } from '@/features/cv/model';

export const CRITERIA = [
  ['Structure', 90, 'Rubriques reconnues et ordre logique.'],
  ['Contenu', 74, 'Expériences décrites, profil un peu court.'],
  ['Mots-clés', 58, 'Deux termes fréquents de votre métier sont absents.'],
  ['Impact', 61, 'Peu de résultats chiffrés.'],
] as const;

type Issue = { title: string; text: string; criterion?: number; gain?: number; major?: boolean; ok?: boolean };

export const ISSUES: Issue[] = [
  { criterion: 3, gain: 34, major: true, title: 'Chiffrez au moins deux résultats', text: 'Une seule ligne d’expérience contient une donnée mesurable.' },
  { criterion: 2, gain: 28, major: true, title: 'Ajoutez « Tests utilisateurs » et « Accessibilité »', text: 'Seulement si vous les pratiquez réellement.' },
  { criterion: 1, gain: 12, title: 'Précisez votre objectif dans le profil', text: 'Une phrase sur le poste que vous visez.' },
  { criterion: 1, gain: 4, title: 'Uniformisez les périodes', text: 'Écrivez toutes les dates au même format.' },
  { ok: true, title: 'Coordonnées complètes', text: 'E-mail, téléphone et ville sont détectés.' },
  { ok: true, title: 'Mise en page lisible', text: 'Aucun tableau ni texte placé dans une image.' },
];

const gains = (done: ReadonlySet<number>, criterion?: number) =>
  ISSUES.reduce((sum, x, i) => sum + (done.has(i) && (criterion === undefined || x.criterion === criterion) ? (x.gain ?? 0) : 0), 0);

export const criterionScores = (done: ReadonlySet<number>) => CRITERIA.map(([, base], i) => Math.min(96, base + gains(done, i)));

/* Part de 72, le score affiché sur le tableau de bord, puis ajoute les corrections appliquées. */
export const totalScore = (done: ReadonlySet<number>) => Math.min(96, 72 + Math.round(gains(done) / 4));

export const verdict = (total: number) => (total >= 85 ? 'Très lisible' : total >= 75 ? 'Solide' : 'À renforcer');

export function extractText(cv: Cv): string {
  return [
    cv.name, cv.title, `${cv.email} | ${cv.phone} | ${cv.city}`, '', 'PROFIL', cv.summary, '', 'EXPÉRIENCES',
    ...cv.experiences.flatMap((x) => [`${x.role} — ${x.company} (${x.period})`, ...x.bullets.split('\n').map((l) => `- ${l}`), '']),
    'FORMATION', ...cv.education.map((x) => `${x.degree} — ${x.school} (${x.period})`), '', 'COMPÉTENCES', cv.skills,
  ].join('\n');
}
