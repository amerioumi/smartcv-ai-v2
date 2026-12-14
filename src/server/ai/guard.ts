/* Contrôle « rien d'inventé » : ce que propose un modèle ne doit contenir aucun chiffre, outil, nom
   propre ni titre absent de ce que la personne a écrit. Ce contrôle par règles ne voit pas tout (une
   responsabilité exagérée en mots courants lui échappe) : chaque proposition reste soumise à la personne. */
import { contains, offerTerms } from '@/features/ats/keywords';
import { skillList } from '@/features/cv/model';
import { fold } from '@/features/import/parse';

const numbers = (text: string) => (text.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(',', '.'));
const wordsOf = (text: string) => new Set(fold(text).match(/[\p{L}\p{N}+#]+/gu) ?? []);
/* Titres, diplômes et rangs : les ajouter change ce que le CV prétend. */
const CLAIMS = /(?<![\p{L}])(master|licence|doctorat|mba|bts|dut|bac\s*\+\s*\d|diplôm\p{L}*|ingénieure?|certifi\p{L}*|bilingue|expert\p{L}*|responsable|directeur|directrice|manager|cheffe?\s+d[e’'])(?![\p{L}])/giu;
/* Un mot capitalisé en milieu de phrase désigne en général un nom propre. */
const PROPER = /(?<![.!?:•\n]\s{0,3})(?<=[\p{L}\p{N},;)’'] )\p{Lu}[\p{L}\p{N}+#.-]*/gu;

export function inventions(after: string, source: string): string[] {
  const known = wordsOf(source);
  const figures = new Set(numbers(source));
  const found = new Set<string>();
  for (const n of numbers(after)) if (!figures.has(n)) found.add(n);
  for (const { term } of offerTerms(after)) if (!contains(source, term)) found.add(term);
  for (const match of after.matchAll(PROPER)) {
    const parts = fold(match[0]).match(/[\p{L}\p{N}+#]+/gu) ?? [];
    if (parts.some((p) => p.length > 1 && !known.has(p))) found.add(match[0]);
  }
  for (const match of after.matchAll(CLAIMS)) if (!fold(source).includes(fold(match[0]))) found.add(match[0]);
  return [...found];
}

/* Des compétences peuvent être reclassées ou retirées, jamais ajoutées. */
export function onlyKnownSkills(after: string, before: string): boolean {
  const known = new Set(skillList(before).map(fold));
  return skillList(after).every((s) => known.has(fold(s)));
}
