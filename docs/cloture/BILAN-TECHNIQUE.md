# Bilan des technologies et des choix techniques

Pour chaque brique : ce qui a été retenu, pourquoi, et ce qui a été écarté ou accepté comme compromis. Le journal chronologique complet est dans [DECISIONS.md](../DECISIONS.md).

## 1. Vue d'ensemble

| Couche | Choix | Version |
|---|---|---|
| Application | Next.js (App Router), React | 16.5.1, 19.3.1 |
| Langage | TypeScript (strict) | 6.0.3 |
| Base de données | PostgreSQL (Neon en production, version portable en local) | 17 (Neon), 18 (local) |
| Accès aux données | Drizzle ORM + `pg` | 0.45.4, 8.23.1 |
| Authentification | better-auth (e-mail + code, double authentification) | 1.7.30 |
| Validation | Zod | 4.6.7 |
| IA | SDK Anthropic ; Claude Haiku 5.5 et Sonnet 5.5 | `@anthropic-ai/sdk` 1.20 |
| PDF | Chromium (Playwright en local, `@sparticuz/chromium-min` en serverless) | 1.66.0 / 158.0.1 |
| Word | docx | 9.16.2 |
| Lecture de fichiers | unpdf (PDF), tesseract.js (OCR français), sharp (images) | 3.1.0 / 7 / 0.35.6 |
| E-mails | nodemailer, SMTP Gmail | 10.6.7 |
| Tests | Vitest, Playwright Test (Edge), axe-core | 5.1.2, 1.66.0 |
| Hébergement | Vercel Hobby (fonctions serverless, région Francfort) | – |
| Design | CSS maison, « Horizon Liquid Glass » (aucune bibliothèque de composants) | – |

## 2. Choix et justifications

### Next.js 16 + React 19, un seul projet
Pages, actions serveur et routes API dans le même dépôt : une seule unité de déploiement, des types partagés entre interface et serveur, et des **actions serveur** pour les écritures (moins de code d'API à écrire et à sécuriser). Un en-tête de sécurité dynamique (CSP à nonce par requête) est posé par `proxy.ts`. *Compromis :* le rendu côté serveur lie l'application à un hébergeur capable de l'exécuter ; Vercel, éditeur de Next.js, l'exécute sans configuration.

### PostgreSQL avec sécurité par ligne forcée
Le besoin central est l'**isolement entre comptes**. Plutôt que de compter sur chaque requête pour filtrer par `user_id`, l'isolement est imposé par la base : 13 tables à RLS **forcée**, rôle applicatif sans droit de contournement, et un seul point d'accès, `withUser(userId, …)`, qui fixe l'utilisateur de la transaction. Un oubli de filtre dans le code ne fuit donc rien. Les verrous utilisés sont tous transactionnels (`pg_advisory_xact_lock`), compatibles avec le pooleur de connexions de Neon. *Alternatives écartées :* base documentaire (pas d'isolement natif ni de transactions relationnelles), filtrage applicatif seul (risque d'oubli).

### Drizzle ORM
Requêtes typées sans magie ni moteur supplémentaire, migrations SQL lisibles (14 fichiers dans `drizzle/`) appliquées en production par un petit script. La RLS se pilote directement en SQL, ce qui convient au choix précédent.

### better-auth
Authentification complète (sessions, codes à usage unique, double authentification TOTP, limitation de débit) en TypeScript, avec **codes hachés** en base, 3 essais, 10 minutes, révocation des sessions après réinitialisation. *Principe retenu :* ne pas écrire soi-même une authentification.

### Claude à deux niveaux de modèles
Chaque fonction a son modèle : Haiku 5.5 (correction, amélioration, adaptation : ≈ 0,0003 à 0,0009 $ l'appel) et Sonnet 5.5 (résumé, lettre, entretien : ≈ 0,005 à 0,01 $). Le choix vient d'un **essai comparatif mesuré** ([EVALUATION-IA.md](../EVALUATION-IA.md)). Aucune fonction n'utilise Opus. Les sorties sont contraintes par un schéma (format imposé), puis contrôlées (inventions, chiffres, adresses). La dépense est **réservée avant** l'appel et **enregistrée après**. *Alternative écartée :* un seul modèle haut de gamme (coût multiplié sans gain mesuré sur les tâches courtes).

### Score ATS par règles, pas par IA
Le score et l'analyse d'offre sont déterministes : gratuits, reproductibles, testables. L'IA ne sert qu'à **proposer des retouches**. *Compromis :* les mots-clés reposent sur un lexique, donc moins fin qu'un modèle.

### Exports : Chromium pour le PDF, `docx` pour Word
Le PDF est rendu par un vrai navigateur à partir de la page d'impression de l'application, pour une **fidélité exacte** avec l'aperçu. Word est généré directement. En serverless, le navigateur standard est trop gros : `@sparticuz/chromium-min` télécharge un Chromium allégé au premier usage (d'où ≈ 7 s à froid). *Compromis assumé* contre un PDF « maison » moins fidèle.

### Import : unpdf, lecture directe du .docx, tesseract.js
Extraction locale, sans service externe ni envoi de fichier : confidentialité et coût nul. L'OCR (français) est limité à 3 pages et 90 s pour tenir dans les limites serverless.

### Déploiement : Vercel Hobby + Neon + Gmail
Choisi parmi huit solutions comparées ([DEPLOIEMENT-GRATUIT.md](../DEPLOIEMENT-GRATUIT.md)) selon un critère : **gratuit, sans carte, sans domaine acheté, assez de mémoire pour PDF et OCR**. Gmail via mot de passe d'application pour les e-mails réels. Les rappels passent par **Vercel Cron** (une exécution quotidienne, limite Hobby). *Écartés :* Docker et VPS (hors du cadre gratuit voulu), Hugging Face.

### Design : CSS maison « Horizon Liquid Glass »
Le design validé sur des **maquettes HTML** (`design-preview/`, jamais modifiées) est reproduit fidèlement et vérifié automatiquement par comparaison d'images (92 captures). Pas de bibliothèque de composants, pour garder la maîtrise du rendu et un faible poids.

### Tests à trois niveaux
Unitaires (règles pures), intégration (base PostgreSQL réelle, RLS comprise), navigateur (parcours complets et accessibilité), plus comparaison visuelle. La base réelle dans les tests d'intégration a permis d'attraper des erreurs de droits que des simulations n'auraient pas vues.

## 3. Ce qui a été difficile

| Difficulté | Cause | Solution |
|---|---|---|
| PDF en ligne en erreur 500 | `playwright-core/browsers.json` absent du paquet serverless | Joindre explicitement le paquet aux routes PDF (`outputFileTracingIncludes`, clés en glob car `[id]` est une classe de caractères) |
| OCR « illisible » en ligne | Noyau `tesseract.js-core` partiellement empaqueté | Joindre tout le noyau ; test dédié `serverless-trace` |
| Déploiement refusé par Vercel | L'auteur du commit n'est pas membre de l'équipe (limite Hobby) | Déployer depuis une copie sans historique Git (script `deploy-vercel.mjs`) |
| Pic de blocage de 740 ms sur l'accueil | Rendu « verre » initialisant un canevas matériel | Initialisation différée, TBT 816 → 348 ms |
| Boucle infinie du rendu « verre » | Optimisation des éléments étroits | Corrigée avant livraison ; détectée par la mesure |
| `/dev/boite-mail` renvoyait 200 | Page « introuvable » rendue en flux | Le contrôle en ligne vérifie le contenu |
| Inscriptions de test bloquées | Limite de débit d'authentification (voulue) | Espacer les essais |

## 4. Ce que je referais autrement

- Mettre en place **dès le début** une chaîne de déploiement de préproduction : les erreurs de paquet serverless n'apparaissaient qu'en ligne.
- Mesurer les performances en continu plutôt qu'en fin de projet.
- Prévoir un compte de démonstration pré-rempli pour la soutenance.
