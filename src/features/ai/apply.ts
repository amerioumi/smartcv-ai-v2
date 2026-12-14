/* Reporte dans le CV un texte accepté par la personne. Rend `null` si le passage visé a changé depuis
   la proposition : on n'écrase jamais une saisie plus récente. */
import { lines, type Cv } from '@/features/cv/model';
import type { Suggestion } from './types';

export function currentText(cv: Cv, s: Suggestion): string | undefined {
  if (s.target !== 'bullet') return cv[s.target];
  const experience = cv.experiences[s.experience!];
  return experience && lines(experience.bullets)[s.line!];
}

export function applySuggestion(cv: Cv, s: Suggestion, text: string): Cv | null {
  const current = currentText(cv, s);
  const value = text.trim();
  if (current === undefined || current.trim() !== s.before.trim() || !value) return null;
  if (s.target !== 'bullet') return { ...cv, [s.target]: value };
  return {
    ...cv,
    experiences: cv.experiences.map((x, i) => (i === s.experience ? { ...x, bullets: lines(x.bullets).map((l, j) => (j === s.line ? value.replace(/\n+/g, ' ') : l)).join('\n') } : x)),
  };
}

export const suggestionLabel = (cv: Cv, s: Suggestion) =>
  s.target === 'summary' ? 'Résumé' : s.target === 'title' ? 'Titre' : s.target === 'skills' ? 'Compétences'
    : `Expérience · ${cv.experiences[s.experience!]?.role || cv.experiences[s.experience!]?.company || s.experience! + 1}`;
