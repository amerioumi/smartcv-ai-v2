/* Comparaison de démonstration entre une annonce et le CV. L'IA la remplacera en phase 5. */
const TERMS: [needle: string, label: string, present: boolean][] = [
  ['recherche utilisateur', 'Recherche utilisateur', true], ['design system', 'Design system', true], ['figma', 'Figma', true], ['prototyp', 'Prototypage', true],
  ['tests utilisateurs', 'Tests utilisateurs', false], ['accessibilit', 'Accessibilité', false], ['agile', 'Méthodes agiles', false], ['anglais', 'Anglais', false],
];

export const CHANGES = [
  { section: 'Profil', from: 'J’aime transformer des parcours complexes en interfaces claires.', to: 'Je mène la recherche utilisateur et transforme des parcours complexes en interfaces claires et accessibles.', terms: ['Accessibilité'], gain: 8 },
  { section: 'Expérience · Studio Méridienne', from: 'Refonte du parcours d’inscription de l’application mobile', to: 'Refonte du parcours d’inscription mobile, validée par des tests utilisateurs', terms: ['Tests utilisateurs'], gain: 9 },
  { section: 'Compétences', from: 'Recherche utilisateur, Prototypage, Design system, Figma', to: 'Recherche utilisateur, Tests utilisateurs, Accessibilité, Design system, Prototypage, Figma', terms: ['Tests utilisateurs', 'Accessibilité'], gain: 6 },
];

export const MIN_OFFER = 80;

export function analyse(offer: string) {
  const text = offer.toLowerCase();
  const found = TERMS.filter(([needle]) => text.includes(needle)).map(([, label, present]) => ({ label, present }));
  const base = found.length ? Math.round(45 + (30 * found.filter((t) => t.present).length) / found.length) : 40;
  return { found, base };
}

export const matchScore = (base: number, accepted: readonly number[]) => Math.min(96, base + accepted.reduce((sum, i) => sum + (CHANGES[i]?.gain ?? 0), 0));
