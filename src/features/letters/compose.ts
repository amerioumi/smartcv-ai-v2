/* La lettre complète : l'application ajoute l'en-tête, la formule d'appel et la signature, qui ne
   passent donc jamais par le fournisseur d'IA. */
export type Tone = 'sobre' | 'chaleureux' | 'direct';
export type Length = 'courte' | 'complete';

const CLOSING: Record<Tone, string> = {
  sobre: 'Je vous prie d’agréer, Madame, Monsieur, l’expression de mes salutations distinguées.',
  chaleureux: 'Au plaisir d’échanger avec vous, bien chaleureusement.',
  direct: 'Je reste disponible pour un entretien.',
};

export type Sender = { name: string; email: string; phone: string; city: string };

export function composeLetter(from: Sender, to: { company: string; role: string; who: string }, tone: Tone, body: string): string {
  const contact = [from.email, from.phone, from.city].filter(Boolean).join(' · ');
  return [
    [from.name, contact].filter(Boolean).join('\n'),
    `À l’attention de ${to.company}\nObjet : candidature au poste de ${to.role}`,
    `${to.who || 'Madame, Monsieur'},`,
    body,
    [CLOSING[tone], from.name].filter(Boolean).join('\n\n'),
  ].filter(Boolean).join('\n\n');
}

export const countWords = (text: string) => text.trim().split(/\s+/).filter(Boolean).length;
