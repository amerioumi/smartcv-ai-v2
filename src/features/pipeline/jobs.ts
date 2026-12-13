/* Candidatures de démonstration. La base de données les remplacera en phase 2. */
export type Job = { id: number; lane: number; company: string; role: string; note: string };

export const LANES = ['À envoyer', 'Envoyée', 'Relancée', 'Entretien', 'Offre'];

const DATA: [number, string, string, string][] = [
  [0, 'Atelier Sillage', 'Product Designer', 'Lettre à finaliser'], [0, 'Maison Cobalt', 'Lead design', 'Avant le 20 décembre'],
  [1, 'Nova Santé', 'Designer produit senior', 'Envoyée le 4 déc.'], [1, 'Orbe Mobilité', 'UX designer', 'Envoyée le 6 déc.'], [1, 'Collectif Rivage', 'Designer d’interaction', 'Envoyée le 8 déc.'], [1, 'Papeterie Lune', 'UI designer', 'Envoyée le 9 déc.'], [1, 'Banque Delta', 'Designer produit', 'Envoyée le 11 déc.'],
  [2, 'Vergers & Co', 'Product Designer', 'Relancée le 2 déc.'], [2, 'Halo Média', 'UX/UI designer', 'Relancée le 5 déc.'], [2, 'Phare Énergie', 'Designer senior', 'Relancée le 10 déc.'],
  [3, 'Studio Lumen', 'Product Designer senior', 'Jeudi 17 déc., 14 h'], [3, 'Ferme Numérique', 'Designer produit', 'Deuxième tour à fixer'], [3, 'Atlas Voyages', 'UX designer', 'Test à rendre lundi'],
  [4, 'Horizon Culture', 'Designer produit senior', 'Réponse attendue le 22 déc.'],
];

export const DEMO_JOBS: Job[] = DATA.map(([lane, company, role, note], i) => ({ id: i + 1, lane, company, role, note }));

/* Entonnoir cumulé : une candidature en entretien a aussi été envoyée. */
export const countReached = (jobs: Job[], lane: number) => jobs.filter((j) => j.lane >= lane).length;
