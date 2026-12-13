/* Rédaction de démonstration à partir de modèles. L'IA la remplacera en phase 5. */
export type Tone = 'sobre' | 'chaleureux' | 'direct';
export type Length = 'courte' | 'complete';
export type Letter = { company: string; role: string; who: string; why: string };

export function writeLetter(v: Letter, tone: Tone, length: Length): string {
  const t = {
    sobre: { open: `Votre offre de ${v.role} a retenu toute mon attention.`, close: 'Je vous prie d’agréer, Madame, Monsieur, l’expression de mes salutations distinguées.' },
    chaleureux: { open: `C’est avec un vrai enthousiasme que je vous propose ma candidature au poste de ${v.role}.`, close: 'Au plaisir d’échanger avec vous, bien chaleureusement.' },
    direct: { open: `Je postule au poste de ${v.role}. Voici ce que j’apporte.`, close: 'Disponible pour un entretien dès cette semaine.' },
  }[tone];
  return [
    `Camille Durand\ncamille.durand@example.com · Lyon\n\nÀ l’attention de ${v.company}\nObjet : candidature au poste de ${v.role}`,
    `${v.who || 'Madame, Monsieur'},`,
    `${t.open}${v.why ? ` Ce qui m’attire chez ${v.company}, c’est ${v.why.replace(/\.$/, '')}.` : ''}`,
    'Designer produit depuis cinq ans, je travaille sur des applications web et mobiles. Chez Studio Méridienne, j’ai repris le parcours d’inscription de l’application mobile et mis en place un design system partagé avec les développeurs.',
    ...(length === 'complete' ? ['Auparavant, à l’Agence Boréale, j’ai conçu quatorze sites et applications et animé des ateliers de co-conception. J’en ai gardé une habitude : partir de l’usage avant de dessiner.'] : []),
    'Je serais heureux d’en discuter avec vous lors d’un entretien.',
    `${t.close}\n\nCamille Durand`,
  ].join('\n\n');
}

export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
