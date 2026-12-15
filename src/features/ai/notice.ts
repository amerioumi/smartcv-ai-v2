/* Ce que l'assistant dit de ce qu'il a écarté ou de ce qu'il n'a pas trouvé : jamais « rien à changer » quand le
   contrôle a refusé des propositions. */
import type { Rejection, Suggestions } from './types';

const REASONS: Record<Rejection, string> = {
  fact: 'elles ajoutaient une information absente de votre CV',
  rewrite: 'elles modifiaient le texte au-delà de l’orthographe',
  other: 'elles touchaient un passage qui ne peut pas être modifié ainsi',
};

/* La phrase qui accompagne la liste, ou rien si le contrôle n'a rien écarté. */
export function rejectedNotice(result: Pick<Suggestions, 'rejected' | 'why'>): string | null {
  if (result.rejected <= 0) return null;
  const reasons = (result.why.length ? result.why : (['fact'] as Rejection[])).map((w) => REASONS[w]);
  return `${result.rejected} proposition(s) écartée(s) par le contrôle : ${reasons.join(' ; ')}.`;
}

/* Le message d'une liste vide. */
export function emptyNotice(result: Pick<Suggestions, 'rejected'>, mode: string): string {
  if (result.rejected > 0) return 'Aucune proposition utilisable : le contrôle a écarté tout ce que l’assistant a proposé. Vous pouvez relancer, ou corriger ces passages vous-même.';
  if (mode === 'correct') return 'Aucune faute trouvée dans le titre, le résumé, les expériences, les formations, les compétences, les langues et les certifications.';
  return 'Aucune proposition : rien à changer ici, ou le CV ne contient pas encore assez de texte.';
}
