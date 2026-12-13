/* Indice de complétude du CV, calculé à partir des champs remplis. Ce n'est pas un score ATS :
   le moteur de règles documenté arrive en phase 4. */
import { lines, skillList, type Cv } from './model';

export type Score = { total: number; parts: [label: string, value: number][] };

export function score(cv: Cv): Score {
  const coordinates = 60 + [cv.name, cv.title, cv.email, cv.phone, cv.city, cv.education.length].filter(Boolean).length * 5;
  const content = Math.min(96, 30 + Math.min(40, cv.summary.length / 6) + cv.experiences.length * 12);
  const skills = Math.min(96, 22 + skillList(cv.skills).length * 9);
  const figures = cv.experiences.flatMap((x) => lines(x.bullets)).filter((b) => /\d/.test(b)).length;
  const results = Math.min(96, 46 + figures * 15);
  const parts: Score['parts'] = [
    ['Coordonnées', Math.min(95, Math.round(coordinates))],
    ['Contenu', Math.round(content)],
    ['Compétences', Math.round(skills)],
    ['Chiffres', Math.round(results)],
  ];
  return { total: Math.round(parts.reduce((sum, p) => sum + p[1], 0) / 4), parts };
}
