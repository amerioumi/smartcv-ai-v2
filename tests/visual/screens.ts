/* Les 15 écrans validés. `ready` passe à vrai quand l'écran réel est construit et doit être comparé. */
export const screens = [
  { name: 'accueil', mockup: 'index', route: '/', ready: true },
  { name: 'connexion', mockup: 'connexion', route: '/connexion', ready: true },
  { name: 'inscription', mockup: 'inscription', route: '/inscription', ready: true },
  { name: 'mot-de-passe', mockup: 'mot-de-passe', route: '/mot-de-passe', ready: true },
  { name: 'tableau-de-bord', mockup: 'dashboard', route: '/tableau-de-bord', ready: true },
  { name: 'createur', mockup: 'createur', route: '/createur', ready: true },
  { name: 'documents', mockup: 'documents', route: '/documents', ready: true },
  /* Phase 4 : la maquette montrait une analyse simulée (score unique, bouton « Corriger »). L’écran réel a une
     autre structure : il n’est plus comparé au pixel, mais comparé à ses propres références validées (tests/approved). */
  { name: 'analyse-ats', mockup: 'ats', route: '/analyse-ats', ready: false },
  /* Phase 5 : les maquettes montraient des résultats simulés préremplis. Les écrans réels partent d’un CV et
     d’une annonce saisis : ils ne sont plus comparés au pixel. Leurs références seront créées après validation. */
  { name: 'adaptation', mockup: 'adaptation', route: '/adaptation', ready: false },
  { name: 'lettres', mockup: 'lettres', route: '/lettres', ready: false },
  { name: 'candidatures', mockup: 'candidatures', route: '/candidatures', ready: true },
  { name: 'entretiens', mockup: 'entretiens', route: '/entretiens', ready: false },
  { name: 'modeles', mockup: 'modeles', route: '/modeles', ready: true },
  { name: 'profil', mockup: 'profil', route: '/profil', ready: true },
  { name: 'tarifs', mockup: 'tarifs', route: '/tarifs', ready: true },
] as const;

export const viewports = [
  { name: 'ordinateur', width: 1440, height: 900 },
  { name: 'tablette', width: 820, height: 1180 },
  { name: 'mobile', width: 390, height: 844 },
] as const;

export const themes = ['dark', 'light'] as const;
