/* Retour de démonstration fondé sur quelques règles. L'IA le complétera en phase 5. */
export type Kind = 'rh' | 'metier';
export type Feedback = [ok: boolean, label: string, text: string];

export const BANK: Record<Kind, string[]> = {
  rh: ['Présentez-vous en deux minutes.', 'Pourquoi souhaitez-vous rejoindre Studio Lumen ?', 'Parlez-moi d’un désaccord avec un collègue et de sa résolution.', 'Quel est votre principal axe de progrès ?'],
  metier: ['Racontez une refonte dont vous êtes fier.', 'Comment préparez-vous un test utilisateur ?', 'Comment faites-vous vivre un design system ?', 'Comment intégrez-vous l’accessibilité à vos projets ?'],
};

export const MIN_ANSWER = 20;

export function feedback(text: string): Feedback[] {
  const words = text.trim().split(/\s+/).length;
  const long = words >= 60;
  const figure = /\d/.test(text);
  const self = /\bj(e|’|')/i.test(text);
  const ending = /(résultat|finalement|depuis|ce qui a)/i.test(text);
  return [
    [long, 'Longueur', long ? 'Réponse assez développée.' : `${words} mots : visez 60 à 180 mots.`],
    [figure, 'Résultat chiffré', figure ? 'Vous donnez une mesure concrète.' : 'Ajoutez un chiffre ou un effet observable.'],
    [self, 'Votre rôle', self ? 'On comprend ce que vous avez fait.' : 'Dites « je » pour préciser votre part.'],
    [ending, 'Conclusion', ending ? 'La réponse aboutit à un effet.' : 'Terminez par le résultat obtenu.'],
  ];
}

export const formatTime = (seconds: number) => `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
