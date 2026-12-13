/* Les CV du compte d'exemple : ceux que montrent les maquettes, enregistrés pour de vrai. */
import { ago } from '../../src/features/cv/time';

const HOUR = 3_600_000;
const FIXED = new Date('2026-11-28T10:00:00Z');

export const EXAMPLE_CVS = [
  { name: 'CV — Designer produit senior', model: 'colonne', accent: '#1f5fd6', updatedAt: () => new Date(Date.now() - 2.1 * HOUR), meta: 'Modifié il y a 2 h' },
  { name: 'CV adapté — Product Designer', model: 'lateral', accent: '#243043', updatedAt: () => new Date(Date.now() - 73 * HOUR), meta: 'Modifié il y a 3 jours' },
  { name: 'CV — version anglaise', model: 'classique', accent: '#243043', updatedAt: () => FIXED, meta: `Modifié ${ago(FIXED)}` },
] as const;
