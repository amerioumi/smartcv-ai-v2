# SmartCV AI : architecture et feuille de route

**Statut : proposition, en attente de validation.** Aucune implémentation n'a commencé.
Date : 13 décembre 2026.

## 1. Analyse de l'existant

### Ce qui est validé
15 écrans de la variante D « Horizon Liquid Glass » (`design-preview/d-horizon-liquid/`), en HTML, CSS et JavaScript natif, sans étape de construction.

| Élément | Fichiers | Sort prévu |
|---|---|---|
| Identité visuelle | `shared/core.css`, `d-horizon-liquid/style.css`, `pages.css` | **Repris tels quels** |
| Verre et réfraction, navigation | `liquid.js` | Logique reprise dans des composants |
| Anneaux, courbe, infobulles, thème | `shared/ui.js` | Réécrit en composants, même rendu |
| Rendu du CV et éditeur | `shared/cv.js`, `pages.js` | Le gabarit du CV devient un composant unique (aperçu, miniatures, PDF) |
| Données | `shared/data.js` et scripts dans les pages | Remplacées par la base de données |
| Photographies | `img/nuit.jpg`, `img/jour.jpg` (CC0) | Reprises, recompressées |

La variante D dépend de `shared/` : une sauvegarde doit inclure les deux dossiers.

### Ce qui est entièrement simulé
Comptes, e-mails, import de fichiers, score ATS, propositions de l'IA, micro, paiement, export. Rien n'est enregistré, sauf les préférences d'affichage dans le navigateur.

### Points d'attention relevés
- **Poids du décor** : 1,9 Mo (nuit) et 1,7 Mo (jour).
- **Flou** : une quinzaine de panneaux de verre sur le tableau de bord, une vingtaine sur la page d'accueil, qui défile.
- **Réfraction** : sa carte est calculée pixel par pixel à chaque redimensionnement, et seul Chromium l'applique.
- **Polices** : chargées depuis Google, ce qui transmet l'adresse IP des visiteurs à un tiers.
- **Navigateurs** : seul Edge a été testé.

## 2. Architecture recommandée

Un **monolithe modulaire** : une seule application, découpée par domaine, plus un processus de tâches de fond.

```
Navigateur
   │ HTTPS, cookie de session
Application Next.js ── pages, actions serveur, API
   ├── PostgreSQL ........ données, sessions, file de tâches
   ├── Stockage privé .... fichiers importés et exportés
   ├── Processus worker .. IA, PDF, rappels, purge
   └── Services externes . API Claude, envoi d'e-mails
```

| Besoin | Choix | Raison |
|---|---|---|
| Application | Next.js 16, React 19, TypeScript | Pages publiques rendues côté serveur et espace privé dans un même projet |
| Styles | Les CSS actuels, sans Tailwind ni bibliothèque d'interface | Réécrire les styles ferait dériver le design |
| Base de données | PostgreSQL | Fiable, contraintes fortes, sécurité par ligne |
| Accès aux données | Drizzle ORM | Léger, migrations en SQL lisible |
| Authentification | Better Auth, dans notre base | Aucun service payant, données chez nous |
| Validation | Zod | Mêmes schémas pour les formulaires, l'API et les réponses de l'IA |
| Tâches de fond | Minuteries du serveur (purge, rappels) ; sur Vercel, tâches planifiées quotidiennes (`/api/cron/*`) | pg-boss avait été envisagé et n'a jamais été utilisé : les deux tâches sont idempotentes et réservées en base, sans file d'attente |
| IA | API Claude (`@anthropic-ai/sdk`), côté serveur uniquement | Sorties structurées, lecture de PDF, réponses en continu |
| Export PDF | Chromium sans interface (Playwright) | Le PDF vient du même composant que l'aperçu, avec du texte sélectionnable |
| Export Word | Bibliothèque `docx` | Fichier modifiable |
| Import | `unpdf` (PDF), `mammoth` (Word) | Extraction locale avant tout envoi à l'IA |
| Tests | Vitest, Playwright | Unitaires, parcours complets, comparaison visuelle avec les maquettes |

Les versions exactes seront vérifiées à l'installation et figées dans le fichier de verrouillage.

**Alternative écartée** : une application React seule (Vite) et une API séparée. Deux déploiements, plus de code de liaison, et une page d'accueil moins bien référencée.

## 3. Structure du projet

```
SmartCV-AI-V2/
├─ design-preview/        maquettes validées, figées, exclues de la construction
├─ docs/                  architecture, décisions, registre des traitements
├─ public/                décors optimisés, icônes
├─ src/
│  ├─ app/
│  │  ├─ (public)/        accueil, tarifs, pages légales
│  │  ├─ (auth)/          connexion, inscription, mot-de-passe
│  │  ├─ (app)/           tableau-de-bord, createur, documents, analyse-ats,
│  │  │                   adaptation, lettres, candidatures, entretiens,
│  │  │                   modeles, profil
│  │  └─ api/             authentification, import, export
│  ├─ ui/                 Glass, Rail, Button, Ring, LineChart, Modal, Switch…
│  ├─ styles/             CSS repris des maquettes
│  ├─ features/           cv, ats, adaptation, lettres, candidatures,
│  │                      entretiens, compte, facturation
│  └─ server/             db, auth, ai, pdf, files, email, jobs, security
├─ worker/                processus de tâches de fond
├─ drizzle/               migrations
└─ tests/                 unit, e2e, visual
```

Chaque dossier de `features/` contient ses composants, ses actions serveur, sa logique métier et ses schémas. Les services externes passent par une interface dans `server/`, pour pouvoir les remplacer ou les simuler.

### Modèle de données (première version)

| Domaine | Tables |
|---|---|
| Compte | `users`, `sessions`, `accounts`, `verifications`, `two_factors`, `profiles`, `consents` |
| CV | `cvs`, `cv_versions` (contenu JSON validé), `uploads` |
| Analyse | `ats_analyses`, `job_offers`, `adaptations` |
| Candidature | `cover_letters`, `applications`, `application_events` |
| Entretien | `interview_sessions`, `interview_answers` |
| Exploitation | `usage_counters`, `ai_requests` (métadonnées seulement), `audit_log`, `subscriptions` (plus tard) |

## 4. Sécurité et confidentialité

### Sécurité
- Mots de passe hachés, e-mail vérifié, cookies `HttpOnly`, `Secure`, `SameSite`.
- Limitation des tentatives, double authentification par application, liste des appareils et révocation.
- Deux barrières entre les comptes : chaque requête filtrée par utilisateur, et sécurité par ligne dans PostgreSQL. Des tests vérifient qu'un compte ne peut pas lire les données d'un autre.
- Fichiers importés : type réel contrôlé, taille limitée, jamais servis publiquement.
- Le texte d'un CV ou d'une annonce est traité comme une donnée, jamais comme une instruction : l'IA n'a aucun outil et sa réponse est validée par un schéma.
- Politique de sécurité de contenu, secrets hors du dépôt, journaux sans données personnelles, dépendances auditées.

### Données personnelles (RGPD)
- Collecte limitée au nécessaire ; aucune donnée de CV dans les journaux ni dans les statistiques.
- Export complet et suppression du compte réels ; les sauvegardes expirent sous 30 jours.
- **L'IA implique un transfert hors de l'Union européenne** (Anthropic, États-Unis) : consentement explicite avant la première utilisation, information dans la politique de confidentialité, accord de traitement à signer. Sans consentement, le reste de l'application fonctionne.
- Polices hébergées par l'application (même rendu).
- Cookies strictement nécessaires uniquement, donc pas de bandeau de consentement tant qu'aucune mesure d'audience n'est ajoutée.

## 5. Intelligence artificielle

- **Score ATS : calculé par des règles, pas par l'IA.** Reproductible, gratuit et explicable. L'IA sert à reformuler et à proposer. Le score reste une estimation, et les valeurs différeront de celles de la démonstration.
- Fonctions IA : structuration d'un CV importé, suggestions, adaptation à une offre, lettres, retour d'entretien.
- Aucune expérience inventée : consigne explicite, comparaison avec le contenu saisi, validation de chaque proposition par l'utilisateur.
- **Modèle par défaut : `claude-opus-5-5`** (4 $ par million de jetons en entrée, 20 $ en sortie). Ordre de grandeur estimé : 0,03 à 0,10 $ par opération, à mesurer. Des modèles moins chers existent (Sonnet 5.5, moitié prix) ; ce choix vous revient, après comparaison de la qualité.
- Quotas par utilisateur et plafond de dépense global.
- Développement et tests avec un **simulateur**, sans coût. L'API réelle n'est activée qu'avec votre accord et votre compte.

## 6. Fidélité visuelle et performance

### Conserver le design
- Mêmes classes et même structure HTML, CSS repris sans retouche.
- Comparaison automatique de captures entre chaque maquette et l'écran réel : 1440, 820 et 390 px, clair et sombre. Tout écart est corrigé ou soumis à votre accord.
- Animations, parallaxe, transparence réduite et « réduire les animations » conservées.

### Alléger Liquid Glass
1. Mesurer d'abord, sur un appareil modeste.
2. Décors en AVIF et WebP à la taille de l'écran ; seul le thème actif est chargé.
3. Réfraction : réservée au rail et aux barres, calculée hors du fil principal et mise en cache.
4. Parallaxe suspendue quand l'onglet est masqué.
5. Sur les appareils à la peine, proposer le mode opaque existant.

Objectifs : affichage principal sous 2,5 s, réaction sous 200 ms, défilement fluide. Toute réduction visible du flou vous serait soumise avant.

## 7. Écrans à ajouter

Ils ne font pas partie des 15 écrans validés. Ils seront composés avec les éléments existants, puis soumis à votre validation.

- Vérification de l'e-mail, saisie du code de double authentification.
- États vides (nouveau compte), chargements, échecs de l'IA, quota atteint.
- Consentement à l'IA.
- Erreurs : 404, 403, 500, hors connexion, maintenance.
- Mentions légales, conditions d'utilisation, confidentialité, cookies.

Les textes légaux seront des **modèles à faire relire par un juriste**. Il me faudra l'identité de l'éditeur.

## 8. Promesses des maquettes à trancher

| Dans la maquette | Difficulté | Proposition |
|---|---|---|
| Connexion Google et LinkedIn | Exige une application déclarée chez chacun | Phase 2 pour Google, LinkedIn ensuite ; boutons masqués en attendant, avec votre accord |
| « Répondre à l'oral » | La reconnaissance vocale du navigateur peut envoyer la voix à un tiers | Texte d'abord, voix plus tard |
| « Améliorer les suggestions avec mes documents » | Rien ne réutilisera les documents | Retirer l'option, avec votre accord |
| Rappels et conseils par e-mail | Exige un fournisseur d'envoi | Boîte locale en développement, fournisseur au lancement |
| Offres payantes | Exige un prestataire de paiement et un statut pour encaisser | Lancer sans paiement, l'ajouter ensuite |
| Interface en anglais | Double les textes à maintenir | Français d'abord |
| « Des modèles qui passent les filtres » | Garantie impossible à prouver | Reformuler, avec votre accord |

## 9. Feuille de route

Chaque phase se termine par une démonstration et attend votre accord. Taille relative : S, M, L.

| Phase | Contenu | Terminée quand | Taille |
|---|---|---|---|
| **0. Socle** | Sauvegarde des maquettes, dépôt Git, projet Next.js, base locale, tests, comparaison visuelle | L'application vide démarre et les maquettes sont archivées | S |
| **1. Design en composants** | Composants, 15 écrans avec données de démonstration, écrans d'erreur | Comparaison visuelle conforme, clair et sombre, trois tailles | L |
| **2. Comptes** | Base, inscription, vérification, connexion, mot de passe oublié, profil, sécurité, export et suppression, pages légales | Un compte réel fonctionne et son isolement est testé | L |
| **3. CV** | Créateur enregistré automatiquement, versions, mes documents, modèles, export PDF puis Word | Un CV est créé, retrouvé et exporté | L |
| **4. Import et ATS** | Import PDF et Word avec vérification des champs, moteur de score, historique | Un vrai CV importé reçoit une analyse expliquée | M |
| **5. IA** | Consentement, suggestions, adaptation, lettres, entretiens, quotas | Fonctions réelles, coût mesuré par opération | L |
| **6. Suivi** | Candidatures, tableau de bord sur données réelles, rappels | Plus aucune donnée fictive dans l'espace privé | M |
| **7. Lancement** | Performance, accessibilité, revue de sécurité, Firefox, Safari, vrais téléphones, hébergement, sauvegardes | Liste de mise en ligne validée | M |
| **8. Ensuite** | Paiement, anglais, voix, connexion LinkedIn | Selon vos priorités | M |

L'import par l'IA (structuration des champs) arrive en phase 5 ; en phase 4, les champs sont reconnus par des règles et corrigés à la main.

### Détail par phase

**Phase 0, socle**
1. Sauvegarde des maquettes (section 10).
2. Projet Next.js, TypeScript strict, règles de code.
3. PostgreSQL local, migrations, `.env.example`.
4. Vitest, Playwright, captures de référence des 15 maquettes.

**Phase 1, design en composants**
1. CSS repris, police Figtree hébergée, décors recompressés.
2. Composants communs : verre, rail, boutons, champs, modale, graphiques.
3. Pages dans l'ordre : accueil et authentification, tableau de bord, créateur, puis les autres.
4. Écrans d'erreur, comparaison visuelle, première mesure de performance.

**Phase 2, comptes**
1. Schéma de base et sécurité par ligne.
2. Inscription, vérification, connexion, mot de passe oublié, double authentification.
3. Profil, préférences, appareils, export et suppression.
4. Pages légales (modèles) et tests d'isolement entre comptes.

**Phase 3, CV**
1. Modèle de contenu du CV et gabarit unique.
2. Éditeur avec enregistrement automatique et versions.
3. Mes documents : recherche, filtre, duplication, suppression.
4. Six modèles, quatre couleurs, export PDF puis Word.

**Phase 4, import et ATS**
1. Dépôt de fichier sécurisé et extraction du texte.
2. Écran de vérification des champs.
3. Règles de score documentées, points à corriger, mots-clés.
4. Historique des scores, qui alimente la courbe de progression.

**Phase 5, IA**
1. Interface fournisseur, simulateur, consentement, quotas, plafond.
2. Jeu d'exemples fictifs pour juger la qualité avant et après chaque réglage.
3. Structuration d'un CV importé, suggestions, adaptation à une offre.
4. Lettres affichées en continu, retour d'entretien.

**Phase 6, suivi**
1. Candidatures : ajout, déplacement (souris, tactile, menu), historique.
2. Tableau de bord calculé sur les données réelles.
3. Rappels et relances par le worker.

**Phase 7, lancement**
1. Budgets de performance tenus sur un téléphone modeste.
2. Accessibilité (contraste, clavier, lecteur d'écran).
3. Revue de sécurité, restauration d'une sauvegarde testée.
4. Hébergement, nom de domaine, e-mails, surveillance.

## 10. Environnement et sauvegarde

### Sur cette machine
| Outil | État |
|---|---|
| Node 26.13, npm 11.20, Git 2.56 | Présents |
| PostgreSQL, Docker, WSL | **Absents** |

Recommandation : installer PostgreSQL pour Windows (gratuit). C'est une installation système, qui demande votre accord. Les tests utiliseront le navigateur Edge déjà installé.

### Sauvegarde des maquettes (première action de la phase 0)
1. Dépôt Git, avec l'étiquette `maquettes-validees-v1`.
2. Archive ZIP de `design-preview/` avec empreintes SHA-256.
3. **Une copie hors de ce disque** (dépôt distant privé ou support externe), à votre initiative : deux copies sur le même disque ne protègent pas d'une panne.

### Hébergement
À choisir en phase 7. L'export PDF et les tâches de fond demandent un serveur permanent (conteneur ou VPS dans l'Union européenne) et une base gérée ou sauvegardée. C'est un coût, donc soumis à votre accord.

## 11. Décisions attendues

1. Valider l'architecture et la feuille de route.
2. Autoriser l'installation de PostgreSQL sur cette machine.
3. Confirmer l'API Claude pour l'IA (payante, activée en phase 5 seulement).
4. Confirmer un premier lancement sans paiement.
5. Accepter ou non les propositions de la section 8.
