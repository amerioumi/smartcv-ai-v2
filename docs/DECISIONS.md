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
- Captures : le rendu variait d'un passage à l'autre, maquettes comparées à elles-mêmes comprises. Causes trouvées et
  traitées (`playwright.config.ts`, `tests/visual/render.ts`), sans toucher au seuil, sans reprise et sans masque :
  dessin par la carte graphique (désormais par le processeur) ; état laissé par les captures précédentes (un navigateur
  neuf par capture) ; environ un processus sur trente dessine le texte plus épais (reconnu à un témoin avant la capture,
  la décision ne dépendant jamais du résultat) ; repeinture partielle selon l'ordre de construction de la page (tout
  est repeint avant la capture, des deux côtés).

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

## Consolidation de la phase 2
- Jeton de session : retiré de toutes les réponses d'authentification ; il ne voyage que dans le cookie `HttpOnly`.
- Essais abusifs : un navigateur qui a déjà prouvé le mot de passe ou l'accès à la boîte e-mail reçoit un cookie signé
  (`smartcv.known.…`, 1 an) et son propre compteur. Les inconnus partagent le compteur de l'adresse : ils se bloquent
  entre eux sans bloquer le titulaire. Depuis un appareil nouveau, pendant une attaque, la réinitialisation du mot de
  passe reste la sortie : un code déjà reçu se saisit même quand les envois sont limités.
- Purge automatique au démarrage puis chaque heure (`src/instrumentation.ts`) : sessions et codes expirés, compteurs
  de plus d'un jour. Sans effet de bord avec plusieurs instances.

### Tables d'authentification : pourquoi pas d'isolement par ligne
`user`, `session`, `account`, `verification`, `two_factor`, `rate_limit` sont lues avant que le compte soit connu
(recherche par adresse ou par jeton). Une politique par compte y serait soit impossible, soit contournable par la même
requête. Protections retenues :
- aucune route n'expose ces tables : liste blanche des opérations, le reste par actions serveur filtrées par compte ;
- requêtes paramétrées ; l'application se connecte avec un rôle sans droit de modifier le schéma ni de contourner
  l'isolement ;
- mots de passe hachés (scrypt), codes e-mail hachés, secret TOTP et codes de secours chiffrés avec `AUTH_SECRET` ;
- l'export des données personnelles n'inclut aucun secret.
Un test échoue si une table nouvelle n'a ni isolement par ligne ni place dans cette liste.

### Risques résiduels
- Les jetons de session sont en clair dans la base (fonctionnement de la bibliothèque) : qui lit la base peut reprendre
  une session. Réponse : accès à la base restreint, chiffrement et sauvegardes protégées.
- Une injection SQL, si elle existait, lirait les tables d'authentification.
- Un inconnu peut encore empêcher une **première** connexion depuis un appareil nouveau pendant un quart d'heure, faire
  envoyer jusqu'à 5 codes par heure à une adresse, ou empêcher son inscription pendant une heure.
- Trois mauvais codes détruisent un code de réinitialisation : un inconnu qui agit au bon moment oblige à recommencer.
- Celui qui a connu le mot de passe garde, par appareil déjà reconnu, un compteur séparé. Il ne devine rien de plus
  qu'un autre après un changement de mot de passe, à raison de 10 essais par quart d'heure et par appareil.
- Mots de passe déjà divulgués ailleurs non refusés ; politique de contenu qui autorise les styles intégrés.
- Alertes modérées `esbuild` via `drizzle-kit`, outil de développement.

## Phase 3 — CV
- Tables `cv` (contenu JSON validé) et `cv_version`, isolées par ligne ; une version ne peut être rattachée qu'à un CV du
  même compte. 50 CV et 20 versions par CV au plus ; un instantané au plus toutes les dix minutes, et avant restauration.
- Enregistrement automatique après 1,2 s, avec numéro de version (un onglet en retard ne peut pas écraser) et brouillon
  dans le navigateur tant que le serveur n'a pas confirmé ; brouillons effacés à la déconnexion.
- Une seule pagination pour l'aperçu et le PDF. Le PDF est produit par Edge (ou Chromium) sans interface qui affiche
  `/impression/cv/…` avec la session du demandeur ; un rendu à la fois, 20 exports par minute et par compte.
- Word (`docx`) : une colonne pour tous les modèles, vrais titres et listes. Plus simple que le PDF, et modifiable.
- Ce qui était simulé a été remplacé ou annoncé : les « suggestions de l'IA », qui inséraient des chiffres inventés, par
  des conseils à base de règles ; le « score ATS » du créateur par un indice de complétude ; l'import par un message.
- Écarts avec les maquettes : en-tête du créateur (état d'enregistrement, bouton « Versions ») ; bouton « Renommer » et
  plus de lettre ni de score dans les documents ; mentions « exemple » sur les tuiles encore fictives du tableau de bord.
- Lisibilité par les logiciels de recrutement : texte réel et ordre de lecture contrôlés, sans garantie pour un logiciel
  donné. Le modèle « Colonne » est le plus sûr ; en « Latéral », un nom ou une adresse très longs peuvent perdre leur
  trait d'union à la coupure de ligne.

## Avant une mise en production
- `APP_URL` en HTTPS, `AUTH_SECRET` propre à la production, `EMAIL_TRANSPORT=smtp`, `SMTP_URL`, `EMAIL_FROM`
  (domaine avec SPF, DKIM, DMARC).
- **Indispensable** : un reverse proxy qui **remplace** l'en-tête `X-Forwarded-For`, et aucun accès direct à l'application.
  Sans lui la limite par adresse IP se contourne ; sans adresse du tout, tout le monde partage le même compteur.
- Base gérée ou sauvegardée, chiffrée, connexion TLS ; journaux qui ne conservent ni cookies ni corps de requête.
- Compléter les pages légales, les faire relire ; fixer les durées de conservation et le registre des traitements.
- Retirer `/ecrans`.
- PDF : installer Chromium sur le serveur (`PDF_BROWSER_CHANNEL` vide) et les polices de repli (Georgia, alphabets non latins,
  émojis), sans quoi certains caractères manqueraient ; prévoir sa mémoire ; `PDF_BASE_URL` si l'application ne se joint
  pas par `APP_URL`. La limite de rendu est propre à chaque instance.

## Photo professionnelle (complément de la phase 3)

- **Facultative** : aucun CV n'en a par défaut. « Afficher sur ce CV » la retire de l'aperçu et des exports sans la supprimer ; l'éditeur conseille un CV sans photo pour les logiciels de recrutement.
- **Propre à chaque CV**, table `cv_photo` isolée par la sécurité par ligne. Elle est recopiée à la duplication, effacée avec le CV ou le compte, et incluse dans l'export des données personnelles.
- **Hors de l'historique des versions** : une suppression est définitive, et restaurer une version ne change pas la photo.
- **Ce qui est conservé** : une copie redressée de 1200 px au plus (pour recadrer, donc avec ce qui est hors cadre) et le carré affiché de 600 px. Le fichier d'origine n'est pas gardé.
- **Contrôles** : JPEG, PNG ou WebP reconnus à leurs premiers octets ; 8 Mo, 200 px de côté au minimum, 40 millions de pixels au maximum ; décodage puis réécriture par `sharp` (métadonnées retirées) ; écriture refusée si l'origine de la demande n'est pas l'application ; 30 modifications par minute ; réponses non mises en cache.
- **Forme par modèle** : Colonne, rond à droite ; Classique, portrait centré au-dessus du nom ; Latéral, rond en tête de colonne ; Bandeau, rond cerclé dans le bandeau ; Filet, portrait à gauche du nom ; Compact, petit carré arrondi à droite.
- **Word** : la forme est découpée dans l'image, ancrée en marge (dans le texte pour Classique). La mise en page reste sur une colonne.
- **Avant la production** : garder `sharp` à jour (il décode des fichiers envoyés par des inconnus), prévoir une analyse antivirus si les images devaient être partagées entre comptes, et chiffrer la base au repos.

## Correctif de l'éditeur (phase 3)

L'ajout et le retrait de formations, les limites de saisie des champs et la nouvelle expérience vide avaient été annoncés mais n'étaient pas dans le code. Ils y sont, avec un parcours de test.

## Fidélité de l'export Word (consolidation de la phase 3)

- Le fichier reprend les marges, tailles et couleurs de la feuille pour chacun des six modèles (1 px = 0,75 point). Cela remplace la colonne unique de la phase 3.
- « Latéral » et « Bandeau » utilisent un tableau pour leurs aplats ; les quatre autres restent en paragraphes. Pour un logiciel de recrutement, « Colonne » est le plus sûr.
- Police : Calibri (Georgia pour « Classique »), la police de l'application n'étant pas installée chez le destinataire. Les retours à la ligne peuvent donc différer du PDF.
- « Latéral » sur plusieurs pages : l'aplat de la colonne ne descend, après la première page, que jusqu'à la fin du texte.
- Vérifié par la structure du fichier et un rendu avec `docx-preview` (outil de test). **Non vérifié dans Microsoft Word ni LibreOffice**, absents de ce poste.

## Phase 4 — import et analyse ATS

### Import
- **Formats** : PDF et Word (.docx), 5 Mo et 15 pages au plus. L'ancien format .doc n'est pas lu.
- **Lecture isolée** : un processus séparé (`scripts/extract.mjs`), sans variables d'environnement, à mémoire limitée (256 Mo), arrêté après 20 secondes, un fichier à la fois. Le format est reconnu à son contenu, pas à son nom. Le lecteur Word n'interprète aucune définition XML et borne la taille décompressée.
- **Rien n'est conservé ni enregistré avant validation** : le fichier reste en mémoire le temps de la lecture ; la personne vérifie et corrige les champs, puis « Créer ce CV ».
- **Aucune invention** : la reconnaissance par règles ne fait que ranger des lignes du fichier. Ce qu'elle ne sait pas placer (langues, certifications, loisirs…) est affiché dans « Non placés ».
- La photo du fichier n'est pas reprise.

### Analyse
- **Trois mesures distinctes** : compatibilité technique (le fichier est-il lisible et rangé ?), contenu (ce qui est écrit est-il complet ?), adéquation à une offre (les termes de l'annonce sont-ils dans le CV ?). Voir `docs/ATS.md`.
- Pour un CV créé ici, c'est le PDF réellement produit qui est relu.
- **Historique** : 50 analyses par compte, les plus anciennes effacées ; table `analysis` isolée par la sécurité par ligne ; effacées avec le CV ou le compte ; incluses dans l'export des données.

### Écarts avec les maquettes
- L'écran « Analyse ATS » montrait une analyse simulée avec un bouton « Corriger ». Rien ne corrige le CV à la place de la personne : la structure a changé, et **cet écran n'est plus comparé au pixel** à sa maquette.
- Tableau de bord : score, progression, critères et recommandations viennent des analyses enregistrées ; la comparaison avec la maquette porte sur l'état sans analyse.
- Page d'accueil : l'import n'est plus annoncé « Bientôt ».

## Consolidation de la phase 4

- **Mots-clés** : lexique séparé (`lexicon.ts`) avec logiciels, acronymes et équivalences ; les listes après « maîtrise de », « logiciels : »… sont lues pour les outils inconnus. L'expression la plus longue l'emporte.
- **Rubriques** : « Langues », « Certifications » et rubriques libres sont des champs du CV, facultatifs (les CV existants restent valides).
- **PDF numérisés** : reconnaissance par `tesseract.js` (Apache 2.0) dans le processus isolé, données françaises installées avec l'application, aucun appel réseau, 3 pages et 90 secondes au plus. L'analyse ATS les signale toujours comme illisibles par un logiciel.
- **Photo à l'import** : proposée, jamais cochée d'avance ; recadrable ensuite. Celle d'un document numérisé n'est pas extraite.
- **Références visuelles ATS** : `tests/approved/`, versionnées, mêmes seuils ; `npm run visual:approve` les refait après un changement accepté.
- **« Mes documents »** : les quatre boutons d'une carte sont disposés sur deux colonnes ; un test vérifie qu'ils ne se touchent ni ne débordent à 390, 820 et 1280 px.

### Limites restantes de la phase 4

- Mots-clés : un synonyme absent du lexique n'est pas reconnu, un outil inconnu écrit en minuscules non plus.
- Import : lecture par des règles ; une mise en page inhabituelle laisse des champs vides ou mal rangés, à corriger à la vérification.
- OCR : français seulement, 3 premières pages, 90 secondes ; des erreurs de lecture sont possibles.
- Fichiers PDF de plus de 15 pages refusés.
- Photo : non extraite d'un document numérisé.
- ATS : des règles techniques, pas la simulation d'un logiciel de recrutement donné.

## Phase 5 — assistant d'IA

- Simulateur par défaut ; un appel payant exige à la fois `AI_PROVIDER=claude`, une clé et `AI_ALLOW_PAID_CALLS=true`.
- `ai_budget` n'a pas d'isolement par ligne : elle ne contient que le total dépensé par mois, sans donnée personnelle.
- Adaptation, lettres et entretiens ne sont plus comparés aux maquettes, qui montraient des résultats simulés
  préremplis. Leurs références visuelles ont été validées le 15 décembre 2026 (voir plus bas).
- Créateur : une carte « Assistant » est ajoutée au-dessus des conseils. Tableau de bord : le nombre de lettres
  est réel. Les maquettes restent intactes ; ces deux changements sont appliqués en mémoire à la comparaison.
- Un modèle par fonction (Haiku simple, Sonnet complexe, Opus seulement sur autorisation), sans repli
  automatique ; plafond d'essai de 1 $ au total, réservé avant chaque appel.
- Contrôle renforcé contre l'exagération des responsabilités, par familles de mots : il écarte plutôt trop que
  pas assez.
- Comparaison des modèles : protocole et règle de décision fixés avant l'essai ([PROTOCOLE-IA.md](PROTOCOLE-IA.md)).
- Références visuelles des trois écrans validées le 15 décembre 2026 (`tests/approved/ai.spec.ts`, 18 images) ;
  pour les refaire après un changement accepté : `npm run visual:approve -- ai.spec`.
- Écran des lettres : « Ton » et « Longueur » placés au-dessus de leurs boutons, seul écart voulu avec la maquette.
- Mobile : un test mesure l'écran réel (pas de défilement horizontal, rien sous la barre du bas) ; les anomalies
  vues sur les captures de page entière sont des effets de capture.
- État d'avancement et prochaines étapes : [ETAT.md](ETAT.md).
- Détail : [IA.md](IA.md).

## Phase 7 (sécurité, performances, accessibilité, production)

- Table `reminder_subscriber` sans sécurité par ligne : le planificateur des rappels doit lister les abonnés de tous les comptes. Elle ne contient qu'un identifiant de compte ; le contenu des rappels (`reminder_sent`) reste isolé par compte.
- Préférences de notification désactivées par défaut (consentement explicite, RGPD), consentement « reminders » journalisé, désabonnement par lien signé.
- Plafond d'actions par compte (120/min) et d'exports PDF simultanés (2) ; réponses d'API jamais mises en cache.
- Rôle de sauvegarde distinct (`smartcv_backup`, lecture seule, contourne la sécurité par ligne) : sauvegarder avec le propriétaire est impossible, la sécurité par ligne forcée le lui interdit.
- Migrations de production par `scripts/migrate-prod.mjs` (drizzle-orm), sans drizzle-kit.
- Hébergement recommandé : VPS européen + Docker Compose ; aucun achat ni déploiement sans votre accord (voir [PRODUCTION.md](PRODUCTION.md)).
- Rapports : [SECURITE.md](SECURITE.md), [PERFORMANCES.md](PERFORMANCES.md), [ACCESSIBILITE.md](ACCESSIBILITE.md).

## Phase 8 révisée

- Le 15/12/2026 : SmartCV AI est un projet académique, non commercial. La phase 8 « monétisation » est remplacée par « déploiement gratuit et finalisation académique » : aucun hébergement payant, aucun domaine acheté, aucun paiement ni abonnement. Étude : [DEPLOIEMENT-GRATUIT.md](DEPLOIEMENT-GRATUIT.md). Architecture non modifiée avant validation.
- Choix validé le 15/12/2026 : Vercel Hobby + Neon PostgreSQL + Gmail (mot de passe d'application). Pas de Docker, Hugging Face ni VPS pour ce déploiement.
- Inscription sur invitation (`SIGNUP_MODE=invite`, `INVITE_CODES`) en ligne ; libre en local.
- Rappels par e-mail en un passage quotidien sur Vercel (`interview_today` remplace `interview_hour`).
- Compteurs de dépense IA : enregistrés en base, donc propres à chaque base (Neon repart de zéro ; le plafond de 1 $ s'y applique indépendamment du local).
