/* Suggestions de démonstration : le fournisseur d'IA les remplacera en phase 5. */
import { lines, skillList, type Cv } from './model';

export type Suggestion = { id: string; title: string; text: string; apply: (cv: Cv) => Cv };

export const suggestions: Suggestion[] = [
  {
    id: 'chiffres', title: 'Chiffrer un résultat', text: 'Exemple à remplacer par votre vraie mesure : « abandon réduit de 18 % ».',
    apply: (cv) => ({
      ...cv,
      experiences: cv.experiences.map((x, i) => {
        if (i) return x;
        const rows = lines(x.bullets);
        rows[0] = "Refonte du parcours d'inscription : abandon réduit de 18 %";
        return { ...x, bullets: rows.join('\n') };
      }),
    }),
  },
  {
    id: 'mots', title: 'Ajouter deux mots-clés', text: '« Tests utilisateurs » et « Accessibilité », si vous les pratiquez.',
    apply: (cv) => ({ ...cv, skills: [...new Set([...skillList(cv.skills), 'Tests utilisateurs', 'Accessibilité'])].join(', ') }),
  },
  {
    id: 'profil', title: 'Préciser votre profil', text: 'Ajouter votre objectif en une phrase.',
    apply: (cv) => ({ ...cv, summary: `${cv.summary.trim()} Je vise un poste de designer produit senior où mener la recherche utilisateur de bout en bout.` }),
  },
];
