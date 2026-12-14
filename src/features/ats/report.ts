/* Le résultat d'une analyse, tel qu'il est enregistré et affiché. */
import { extraList, lines, type Cv } from '@/features/cv/model';
import { plainText } from '@/features/import/types';
import { rules, scores, type Rule, type Scores, type Subject } from './engine';
import { matchOffer, type Match } from './keywords';

export type Report = Scores & { rules: Rule[]; match: Match | null; text: string; pages: number | null };

export const cvParts = (cv: Cv): [string, string][] => [
  ['Poste visé', cv.title], ['Profil', cv.summary],
  ['Expériences', cv.experiences.map((x) => `${x.role}\n${x.company}\n${lines(x.bullets).join('\n')}`).join('\n')],
  ['Formation', cv.education.map((x) => `${x.degree}\n${x.school}`).join('\n')],
  ['Compétences', cv.skills],
  ['Langues', cv.languages ?? ''], ['Certifications', cv.certifications ?? ''],
  ['Autres rubriques', extraList(cv).map((e) => `${e.title}\n${e.text}`).join('\n')],
];

export function buildReport(subject: Subject, offer = ''): Report {
  const list = rules(subject);
  return { ...scores(list), rules: list, match: matchOffer(offer, cvParts(subject.cv)), text: plainText(subject.file).slice(0, 20_000), pages: subject.file.pages };
}
