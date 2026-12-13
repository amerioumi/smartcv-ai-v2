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

## Phase 2 — comptes
- Better Auth 1.7 dans notre base. Seules les routes d'une liste blanche répondent ; les opérations sensibles sont des actions
  serveur qui redemandent le mot de passe (5 erreurs par quart d'heure au plus).
- Connexion par simple code e-mail désactivée : elle contournerait la double authentification. Un code de vérification ne
  peut pas rouvrir une session sur un compte déjà vérifié.
- Double authentification par application (TOTP) et dix codes de secours ; pas d'« appareil de confiance ».
- Limitation des essais par adresse IP (Better Auth) et par adresse e-mail (`src/server/auth/throttle.ts`).
- Isolement : filtrage par compte dans chaque requête, et sécurité par ligne sur `profile`, `consent`, `audit_log`.
  Les tables d'authentification n'en ont pas : la bibliothèque les lit avant de connaître le compte.
- E-mails : dossier local en développement (`/dev/boite-mail`), SMTP en production. En local le serveur n'écoute que sur la machine.
- L'interface du profil n'affiche que ce qui fonctionne : import de photo et consommation mensuelle retirés pour l'instant.
- Les CV, documents, analyses et candidatures affichés restent des exemples jusqu'aux phases 3 à 6.

## Avant une mise en production
- `APP_URL` en HTTPS, `AUTH_SECRET` propre à la production, `EMAIL_TRANSPORT=smtp`, `SMTP_URL`, `EMAIL_FROM`
  (domaine avec SPF, DKIM, DMARC).
- Reverse proxy qui **remplace** l'en-tête `X-Forwarded-For` ; sans lui la limite par adresse IP se contourne.
- Base gérée ou sauvegardée, chiffrée, connexion TLS ; purge planifiée des sessions, codes et compteurs expirés.
- Compléter les pages légales, les faire relire ; fixer les durées de conservation et le registre des traitements.
- Retirer `/ecrans`.
