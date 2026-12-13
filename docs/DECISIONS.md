# Décisions

## 13 décembre 2026, validation par le porteur du projet
- Architecture et feuille de route de `ARCHITECTURE.md` approuvées.
- PostgreSQL installé localement. IA : simulateur pendant le développement, fournisseur remplaçable.
- Premier lancement sans paiement, intégration préparée pour plus tard.
- Aucune fonctionnalité fictive dans la version finale.
- À demander avant : opération destructive, installation système, dépense, décision majeure.

### Changements approuvés par rapport aux maquettes (appliqués dans l'application, pas dans `design-preview/`)
1. Retirer « Améliorer les suggestions avec mes documents ».
2. Reformuler « Des modèles qui passent les filtres ».
3. Masquer les connexions Google et LinkedIn tant qu'elles ne fonctionnent pas.
4. Réponses d'entretien à l'écrit avant l'oral.
5. Interface en français au lancement.

## Phase 0
- PostgreSQL en binaires officiels portables (`.local/`), port 5433, écoute locale : ni service Windows ni droits administrateur.
- TypeScript 6.0 : les outils d'analyse ne prennent pas encore en charge la version 7.
- ESLint 9 : compatibilité des règles React.
- Comparaison visuelle : seuil par pixel 0,02 (la valeur par défaut laissait passer un changement d'opacité du verre).
  Limites : états au repos seulement (ni survol, ni animations, ni fenêtres modales), et le décor fixe ne couvre
  que la première hauteur d'écran dans les captures pleine page.
- Tests et construction en série : la machine de développement manque de mémoire en parallèle.

## Phase 1 — interfaces
- Les styles des maquettes sont repris tels quels (`src/styles/core.css`, `horizon.css`, `pages.css`). Les ajouts sont dans `app.css`.
- Les données sont fictives et restent dans le navigateur : rien n'est enregistré avant la phase 2.
- Photos de décor recompressées en WebP, mêmes dimensions (PSNR 39 dB, contrôlé par `tests/visual/photos.spec.ts`).
- Écarts avec les maquettes, en plus des changements approuvés :
  liens légaux au pied de l'accueil (à la place de la mention « maquette ») et sous l'inscription ;
  messages d'export et de suggestion reformulés ; profil sans choix de langue ni option « Améliorer les suggestions ».
- Écrans ajoutés : 404, 403, 500, hors ligne, maintenance (`MAINTENANCE=1`, code 503), chargement, liste de documents vide,
  consentement IA, échec et quota IA, vérification de l'e-mail, double authentification, quatre pages légales (modèles à faire relire).
- `/ecrans` est une page de revue temporaire, à retirer avant la mise en production.
- Captures : le lissage du texte varie d'un passage à l'autre sur cette machine, maquettes comparées à elles-mêmes comprises.
  Le seuil reste inchangé ; `scripts/visual.mjs` reprend uniquement les captures en échec (3 fois au plus).
