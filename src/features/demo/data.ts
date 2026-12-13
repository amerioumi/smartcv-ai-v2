/* Données de démonstration (personnes et entreprises fictives).
   Elles seront remplacées par la base de données : phases 2 à 6. */
import type { Cv } from '@/features/cv/model';

export const demoCv: Cv = {
  name: 'Camille Durand',
  title: 'Designer produit',
  email: 'camille.durand@example.com',
  phone: '06 00 00 00 00',
  city: 'Lyon',
  summary: "Designer produit avec 5 ans d'expérience sur des applications web et mobiles. J'aime transformer des parcours complexes en interfaces claires.",
  experiences: [
    { role: 'Designer produit', company: 'Studio Méridienne', period: '2023 – aujourd’hui', bullets: "Refonte du parcours d'inscription de l'application mobile\nMise en place d'un design system partagé avec les développeurs" },
    { role: 'UI designer', company: 'Agence Boréale', period: '2021 – 2023', bullets: 'Conception de 14 sites et applications pour des clients variés\nAnimation d’ateliers de co-conception' },
  ],
  education: [{ degree: 'Master Design d’interaction', school: 'École des Arts Numériques (fictive)', period: '2019 – 2021' }],
  skills: 'Recherche utilisateur, Prototypage, Design system, Figma',
};

export const docs = [
  { icon: 'file', name: 'CV — Designer produit senior', meta: 'Modifié il y a 2 h', score: 72 },
  { icon: 'mail', name: 'Lettre — Studio Lumen', meta: 'Modifié hier', score: null },
  { icon: 'target', name: 'CV adapté — Product Designer', meta: 'Modifié lundi', score: 86 },
  { icon: 'file', name: 'CV — version anglaise', meta: 'Modifié le 28 novembre', score: 68 },
] as const;

export const progress = [
  { l: 'Sem. 1', v: 48 }, { l: 'Sem. 2', v: 53 }, { l: 'Sem. 3', v: 51 }, { l: 'Sem. 4', v: 60 },
  { l: 'Sem. 5', v: 64 }, { l: 'Sem. 6', v: 63 }, { l: 'Sem. 7', v: 69 }, { l: 'Sem. 8', v: 72 },
] as const;

export const breakdown = [['Structure', 90], ['Contenu', 74], ['Mots-clés', 58], ['Impact', 61]] as const;
export const pipeline = [['Envoyées', 12], ['Relancées', 7], ['Entretiens', 4], ['Offres', 1]] as const;

export const recos = [
  { kind: 'warn', title: 'Chiffrez vos résultats', text: 'Une seule expérience contient une donnée mesurable.' },
  { kind: 'warn', title: 'Mots-clés manquants', text: '« Tests utilisateurs » et « Accessibilité » reviennent dans vos offres visées.' },
  { kind: 'good', title: 'Structure lisible', text: 'Les rubriques sont reconnues par les logiciels de recrutement.' },
] as const;

export const plans = [
  { name: 'Découverte', price: '0 €', per: 'pour toujours', cta: 'Commencer', featured: false, items: ['1 CV', '3 modèles', '1 analyse ATS par mois', 'Export PDF'] },
  { name: 'Pro', price: '12 €', per: 'par mois', cta: 'Choisir Pro', featured: true, items: ['CV illimités', 'Tous les modèles', 'Analyses ATS illimitées', 'Adaptation aux offres', 'Lettres de motivation'] },
  { name: 'Carrière', price: '24 €', per: 'par mois', cta: 'Choisir Carrière', featured: false, items: ['Tout le plan Pro', 'Suivi des candidatures', 'Préparation aux entretiens', 'CV en plusieurs langues'] },
] as const;

export const steps = [
  ['Importez ou démarrez', 'Déposez un CV existant ou partez d’une page blanche guidée, section par section.'],
  ['Analysez', 'Le score ATS montre ce que les logiciels de recrutement lisent, et ce qu’ils manquent.'],
  ['Adaptez et envoyez', 'Collez une offre : SmartCV propose les ajustements, vous gardez la main sur chaque mot.'],
] as const;

export const faq = [
  ['Qu’est-ce qu’un score ATS ?', 'Une estimation de la facilité avec laquelle un logiciel de tri de candidatures lit votre CV. Ce n’est pas une garantie d’entretien.'],
  ['L’IA invente-t-elle des expériences ?', 'Non. Elle reformule et structure ce que vous avez saisi, et vous validez chaque proposition.'],
  ['Puis-je importer mon CV actuel ?', 'Oui, aux formats PDF et Word. Vous vérifiez les champs reconnus avant de continuer.'],
  ['Mes données sont-elles privées ?', 'Le principe du produit : vos documents vous appartiennent et sont supprimables à tout moment.'],
] as const;
