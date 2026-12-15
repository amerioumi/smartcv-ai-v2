/* Reporte dans le CV un texte accepté par la personne. Rend `null` si le passage visé a changé depuis
   la proposition : on n'écrase jamais une saisie plus récente. */
import { lines, type Cv } from '@/features/cv/model';
import type { Suggestion } from './types';

const at = <T>(list: T[], index: number | null): T | undefined => (index === null ? undefined : list[index]);

/* Le texte actuel du champ visé. */
export function currentText(cv: Cv, s: Suggestion): string | undefined {
  switch (s.target) {
    case 'summary': case 'title': case 'skills': return cv[s.target];
    case 'languages': case 'certifications': return cv[s.target] ?? '';
    case 'bullet': { const x = at(cv.experiences, s.experience); return x && lines(x.bullets)[s.line!]; }
    case 'role': return at(cv.experiences, s.experience)?.role;
    case 'period': return at(cv.experiences, s.experience)?.period;
    case 'degree': return at(cv.education, s.experience)?.degree;
    case 'eduPeriod': return at(cv.education, s.experience)?.period;
    case 'extraTitle': return at(cv.extras ?? [], s.experience)?.title;
    case 'extraText': return at(cv.extras ?? [], s.experience)?.text;
  }
}

const map = <T>(list: T[], index: number | null, change: (item: T) => T) => list.map((item, i) => (i === index ? change(item) : item));

export function applySuggestion(cv: Cv, s: Suggestion, text: string): Cv | null {
  const current = currentText(cv, s);
  const value = text.trim();
  if (current === undefined || current.trim() !== s.before.trim() || !value) return null;
  /* Un intitulé ou une période tient sur une ligne ; les champs de plusieurs lignes gardent les leurs. */
  const oneLine = value.replace(/\n+/g, ' ');
  switch (s.target) {
    case 'summary': case 'title': case 'skills': case 'languages': case 'certifications': return { ...cv, [s.target]: value };
    case 'bullet': return { ...cv, experiences: map(cv.experiences, s.experience, (x) => ({ ...x, bullets: lines(x.bullets).map((l, j) => (j === s.line ? oneLine : l)).join('\n') })) };
    case 'role': return { ...cv, experiences: map(cv.experiences, s.experience, (x) => ({ ...x, role: oneLine })) };
    case 'period': return { ...cv, experiences: map(cv.experiences, s.experience, (x) => ({ ...x, period: oneLine })) };
    case 'degree': return { ...cv, education: map(cv.education, s.experience, (x) => ({ ...x, degree: oneLine })) };
    case 'eduPeriod': return { ...cv, education: map(cv.education, s.experience, (x) => ({ ...x, period: oneLine })) };
    case 'extraTitle': return { ...cv, extras: map(cv.extras ?? [], s.experience, (x) => ({ ...x, title: oneLine })) };
    case 'extraText': return { ...cv, extras: map(cv.extras ?? [], s.experience, (x) => ({ ...x, text: value })) };
  }
}

export function suggestionLabel(cv: Cv, s: Suggestion): string {
  const job = at(cv.experiences, s.experience);
  const where = job?.role || job?.company || (s.experience ?? 0) + 1;
  switch (s.target) {
    case 'summary': return 'Résumé';
    case 'title': return 'Titre';
    case 'skills': return 'Compétences';
    case 'languages': return 'Langues';
    case 'certifications': return 'Certifications';
    case 'role': return `Intitulé du poste · ${where}`;
    case 'period': return `Période · ${where}`;
    case 'degree': return `Formation · ${at(cv.education, s.experience)?.degree || (s.experience ?? 0) + 1}`;
    case 'eduPeriod': return `Période de formation · ${at(cv.education, s.experience)?.degree || (s.experience ?? 0) + 1}`;
    case 'extraTitle': case 'extraText': return `Rubrique · ${at(cv.extras ?? [], s.experience)?.title || (s.experience ?? 0) + 1}`;
    case 'bullet': return `Expérience · ${where}`;
  }
}
