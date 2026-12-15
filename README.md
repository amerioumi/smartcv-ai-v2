# SmartCV AI

SmartCV AI est une application web de **création et d'optimisation de CV assistées par intelligence artificielle** : on y crée ou importe un CV, on l'analyse (score ATS), on l'adapte à une offre, on rédige une lettre de motivation, on prépare ses entretiens et on suit ses candidatures, le tout dans une interface « verre liquide » (Horizon Liquid Glass).

> **Projet académique, non commercial.** Il est hébergé gratuitement, sans paiement ni abonnement, et l'inscription se fait sur invitation.

| | |
|---|---|
| **Application en ligne** | https://smartcv-ai-v2.vercel.app (inscription sur invitation) |
| **Pour le professeur** | [Guide de démonstration](docs/cloture/GUIDE-PROFESSEUR.md) · [Scénario de soutenance](docs/cloture/SOUTENANCE.md) |
| **Pour l'utilisateur** | [Guide utilisateur illustré](docs/guide/GUIDE-UTILISATEUR.md) |
| **Pour le lecteur technique** | [Documentation technique](docs/TECHNIQUE.md) · [Diagrammes](docs/cloture/DIAGRAMMES.md) · [Bilan technique](docs/cloture/BILAN-TECHNIQUE.md) |

![Créateur de CV](docs/guide/img/createur.jpg)

## Fonctionnalités

- **Comptes sécurisés** : inscription sur invitation, confirmation par code envoyé par e-mail, mot de passe oublié, double authentification (application TOTP), export et suppression complète des données (RGPD).
- **Créateur de CV** : édition par rubriques avec aperçu A4 en direct, 3 modèles (Colonne, Classique, Latéral), couleur d'accentuation, photo facultative (recadrage), historique des versions, jauge de complétude.
- **Exports** : PDF (rendu fidèle) et Word (.docx) du CV et des lettres.
- **Import** : CV existant en PDF ou Word, avec **OCR en français** pour les documents numérisés.
- **Analyse ATS** : score sur 100 et recommandations calculés par règles (gratuit, sans IA), avec analyse des attentes d'une offre.
- **Assistant d'IA (Claude)** : corriger l'orthographe, améliorer les descriptions, proposer un résumé, adapter le CV à une offre, rédiger une lettre de motivation, préparer un entretien (questions, retour sur une réponse, bilan). Chaque proposition s'accepte ou se refuse une à une.
- **Suivi des candidatures** : tableau Kanban, historique, statistiques, relances et entretiens, rappels par e-mail (avec consentement et désabonnement).
- **Tableau de bord**, **documents** (CV et lettres), **profil** et préférences.
- **Accessibilité** WCAG 2.2 AA contrôlée automatiquement (0 violation), thème clair et sombre, ordinateur, tablette et mobile.

Le détail, avec les preuves de test de chaque fonction, est dans l'[audit fonctionnel](docs/cloture/AUDIT-FONCTIONNEL.md).

## Technologies

Next.js 16 (App Router) · React 19 · TypeScript 6 · PostgreSQL 17 (Neon) avec sécurité par ligne · Drizzle ORM · better-auth · Zod 4 · Anthropic Claude (Haiku 5.5 et Sonnet 5.5) · Playwright/Chromium (PDF) · docx · tesseract.js · nodemailer (Gmail) · Vitest · Playwright Test · Vercel Hobby. Justification de chaque choix : [BILAN-TECHNIQUE.md](docs/cloture/BILAN-TECHNIQUE.md).

## Architecture en bref

```mermaid
flowchart LR
  U[Navigateur] --> V[Vercel : Next.js, routes API, PDF, OCR]
  V --> D[(Neon PostgreSQL, RLS forcée)]
  V --> G[Gmail SMTP]
  V --> A[API Anthropic, plafond 0,65 $]
```

Tous les diagrammes (déploiement, base de données, flux d'inscription, d'export, d'IA, d'import, de rappels) : [DIAGRAMMES.md](docs/cloture/DIAGRAMMES.md).

## Installation locale

Prérequis : Node 24 ou plus récent, Microsoft Edge (tests de navigateur) et PostgreSQL 18 portable placé dans `.local/pgsql/` (extraire `bin`, `lib` et `share` de l'archive officielle `postgresql-18.7-4-windows-x64-binaries.zip`, aucune installation système).

```
npm ci
npm run db:init      # crée .env (mots de passe aléatoires) et la base
npm run db:start
npm run db:setup     # rôles et bases
npm run db:migrate   # tables (développement et test)
npm run dev
```

Puis ouvrir http://localhost:3000. Créez un compte sur `/inscription` ; en local les e-mails arrivent dans la boîte de développement http://localhost:3000/dev/boite-mail. La page `/ecrans` liste tous les écrans. `npm run db:stop` arrête la base.

L'assistant d'IA fonctionne par défaut en **simulation** (aucun appel, aucun coût). Pour l'IA réelle, voir [docs/IA.md](docs/IA.md) : clé dans `.env` (jamais dans Git) et `AI_ALLOW_PAID_CALLS=true`.

Pour essayer la version construite : `npm run build` puis `npm run start`.

## Vérifier

| Commande | Rôle |
|---|---|
| `npm run check` | Maquettes intactes, analyse (lint), types, tests unitaires et d'intégration, construction, parcours de navigateur |
| `npm run visual:check` | Compare l'application aux maquettes validées (92 captures) |
| `npm run vercel:check -- <url>` | Contrôle d'une instance en ligne (santé, en-têtes, protections, exports) |
| `npm run load`, `npm run perf`, `npm run exports:time` | Mesures de charge, de chargement et d'export |

Résultats : 306 tests unitaires et d'intégration, 87 parcours de navigateur, 92 comparaisons visuelles, tous réussis. Bilan complet : [BILAN-QUALITE.md](docs/cloture/BILAN-QUALITE.md).

## Déploiement

Le déploiement gratuit sur Vercel Hobby, Neon et Gmail est décrit dans [DEPLOIEMENT-VERCEL.md](docs/DEPLOIEMENT-VERCEL.md) (`npm run deploy:vercel`). Aucun secret n'est versionné : tout passe par des variables d'environnement.

## Organisation du dépôt

| Dossier | Contenu |
|---|---|
| `src/app` | Pages et routes API (Next.js) |
| `src/features` | Un dossier par fonction : écrans, modèle de données, actions serveur |
| `src/server` | Base de données, authentification, IA, PDF, Word, import, e-mails, journaux |
| `drizzle/` | Migrations SQL |
| `tests/` | Tests unitaires, d'intégration, de navigateur et références visuelles |
| `scripts/` | Base locale, migrations de production, déploiement, mesures |
| `design-preview/` | Maquettes validées : **référence de design, ne pas modifier** |
| `docs/` | Documentation (voir ci-dessous) |

## Documentation

| Document | Sujet |
|---|---|
| [docs/ETAT.md](docs/ETAT.md) | État d'avancement et reprise du travail |
| [docs/TECHNIQUE.md](docs/TECHNIQUE.md) | Documentation technique détaillée |
| [docs/cloture/](docs/cloture/) | Clôture académique : audit, recette, démonstration, bilans, coûts et limites |
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md), [docs/DECISIONS.md](docs/DECISIONS.md) | Architecture initiale et journal des décisions |
| [docs/SECURITE.md](docs/SECURITE.md), [docs/PERFORMANCES.md](docs/PERFORMANCES.md), [docs/ACCESSIBILITE.md](docs/ACCESSIBILITE.md) | Audits de la phase 7 |
| [docs/IA.md](docs/IA.md), [docs/EVALUATION-IA.md](docs/EVALUATION-IA.md), [docs/ATS.md](docs/ATS.md) | IA, évaluation des modèles, score ATS |

## Limites

Projet académique à usage de démonstration : base et hébergement gratuits (veille et démarrage à froid), IA plafonnée à 0,65 $, pas de paiement, pas de test d'intrusion externe, Docker non testé. Détail : [COUTS-ET-LIMITES.md](docs/cloture/COUTS-ET-LIMITES.md).
