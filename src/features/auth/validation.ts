/* Règles de saisie, partagées entre les formulaires et, en phase 2, le serveur. */
export const isEmail = (value: string) => /^\S+@\S+\.\S+$/.test(value);

export const STRENGTH = ['Très faible', 'Faible', 'Moyen', 'Bon', 'Excellent'] as const;

export function passwordStrength(value: string): number {
  if (!value) return 0;
  return [value.length >= 8, /[A-Z]/.test(value) && /[a-z]/.test(value), /\d/.test(value), /[^A-Za-z0-9]/.test(value)].filter(Boolean).length;
}

export const isCode = (value: string) => /^\d{6}$/.test(value);
