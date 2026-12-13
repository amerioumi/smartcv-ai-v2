/* Score indicatif de la démonstration. Le moteur de règles complet arrive en phase 4. */
import { lines, skillList, type Cv } from './model';

export type Score = { total: number; parts: [label: string, value: number][] };

export function score(cv: Cv): Score {
  const structure = 60 + [cv.name, cv.title, cv.email, cv.phone, cv.city, cv.education.length].filter(Boolean).length * 5;
  const content = Math.min(96, 30 + Math.min(40, cv.summary.length / 6) + cv.experiences.length * 12);
  const keywords = Math.min(96, 22 + skillList(cv.skills).length * 9);
  const figures = cv.experiences.flatMap((x) => lines(x.bullets)).filter((b) => /\d/.test(b)).length;
  const impact = Math.min(96, 46 + figures * 15);
  const parts: Score['parts'] = [
    ['Structure', Math.min(95, Math.round(structure))],
    ['Contenu', Math.round(content)],
    ['Mots-clés', Math.round(keywords)],
    ['Impact', Math.round(impact)],
  ];
  return { total: Math.round(parts.reduce((sum, p) => sum + p[1], 0) / 4), parts };
}
