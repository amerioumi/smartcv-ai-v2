export type AiCode = 'CONSENT' | 'CALLS' | 'BUDGET_DAY' | 'BUDGET_MONTH' | 'BUDGET_GLOBAL' | 'BUDGET_TOTAL' | 'PENDING' | 'BUSY' | 'TIMEOUT' | 'UNAVAILABLE' | 'CONFIG' | 'REFUSED' | 'INVALID_OUTPUT' | 'TOO_LONG';

export const AI_ERRORS: Record<AiCode, string> = {
  CONSENT: 'Autorisez d’abord l’envoi de vos textes à l’assistant.',
  CALLS: 'Vous avez atteint le nombre de demandes d’aujourd’hui. Revenez demain.',
  BUDGET_DAY: 'La limite de dépense du jour est atteinte. Revenez demain.',
  BUDGET_MONTH: 'La limite de dépense du mois est atteinte.',
  BUDGET_TOTAL: 'Le plafond d’essai de l’assistant est atteint. L’administrateur doit le relever.',
  BUDGET_GLOBAL: 'Le plafond de dépense de l’application est atteint. L’assistant reprendra le mois prochain.',
  PENDING: 'La même demande est déjà en cours.',
  BUSY: 'Le service d’IA est très sollicité. Réessayez dans un instant.',
  TIMEOUT: 'L’assistant a mis trop de temps à répondre. Réessayez.',
  UNAVAILABLE: 'Le service d’IA est indisponible. Vos données sont intactes ; réessayez plus tard.',
  CONFIG: 'L’assistant est mal configuré. L’administrateur doit vérifier la clé et le modèle.',
  REFUSED: 'L’assistant n’a pas voulu traiter ce texte. Reformulez-le et réessayez.',
  INVALID_OUTPUT: 'La réponse de l’assistant n’était pas exploitable. Réessayez.',
  TOO_LONG: 'Le texte est trop long pour l’assistant. Raccourcissez-le.',
};

/* `usage` : ce qui a tout de même été consommé, à compter. */
export class AiError extends Error {
  constructor(public code: AiCode, public usage?: { input: number; output: number; cacheRead: number; cacheWrite: number; model: string }, public attempts = 0) { super(code); }
}
