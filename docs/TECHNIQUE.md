# Documentation technique

Document de référence pour comprendre, exécuter, exploiter et faire évoluer SmartCV AI V2. Pour les diagrammes, voir [cloture/DIAGRAMMES.md](cloture/DIAGRAMMES.md) ; pour le pourquoi des choix, [cloture/BILAN-TECHNIQUE.md](cloture/BILAN-TECHNIQUE.md) ; pour l'historique des décisions, [DECISIONS.md](DECISIONS.md).

## 1. Principes directeurs

1. **Le design est une référence figée.** `design-preview/` (maquettes HTML) ne se modifie jamais ; l'application le reproduit et un test visuel le vérifie.
2. **La base protège les données**, pas seulement le code : sécurité par ligne forcée.
3. **L'IA propose, l'utilisateur décide** : rien n'est envoyé sans accord, rien n'est appliqué sans acceptation, la dépense est plafonnée.
4. **Aucun secret dans le code ni dans Git** : tout vient de variables d'environnement validées au démarrage.
5. **Le local reste utilisable** : tout fonctionne hors ligne avec une base portable et une IA simulée.

## 2. Structure du code

```
src/
  app/                 pages (App Router) et routes API ; layout racine, pages d'erreur
  features/<domaine>/  écrans React, modèle de données, actions serveur, logique pure
    account auth profile   comptes, confirmation, double authentification, RGPD
    cv templates photo     créateur, modèles, versions, photo
    documents import       liste des documents, import PDF/Word/OCR
    ats adaptation         score ATS, adaptation à une offre
    ai letters interview   assistant, lettres, entretiens
    applications dashboard candidatures, tableau de bord, rappels
    marketing pricing legal states demo review   pages publiques, états, écrans de contrôle
  server/              code exécutable seulement côté serveur (import 'server-only')
    db/                client PostgreSQL (withUser), schéma Drizzle
    auth/              better-auth, invitation, limitation de débit, appareils connus
    ai/                fournisseur, routage, budget, gardes, prix, tâches, expurgation
    pdf.ts docx.ts extract.ts photo.ts   exports et lecture de fichiers
    email/ reminders.ts cron.ts purge.ts audit.ts log.ts env.ts
  proxy.ts             en-têtes de sécurité, CSP à nonce, protection des routes
drizzle/               14 migrations SQL
scripts/               base locale, migrations de production, déploiement, mesures, recette
tests/                 unit/, integration/, e2e/, support/, approved/ (références visuelles)
design-preview/        maquettes validées (lecture seule)
docs/                  documentation
```

Règle de dépendance : `app` → `features` → `server`. La logique métier (score, avis, quotas) est écrite en fonctions pures, testables sans base.

## 3. Exécution

### Local
Voir le [README](../README.md). La base PostgreSQL portable écoute sur le port 5433 (rôles `smartcv_owner`, `smartcv_app`, bases `smartcv_dev`, `smartcv_test`). `npm run db:init` crée `.env` avec des mots de passe aléatoires. Les e-mails sont écrits dans un dossier et lisibles sur `/dev/boite-mail` (route absente en production). Les tests de navigateur lancent le **build de production** : toujours `npm run build` avant.

### Production
Vercel Hobby (région `fra1`), Neon PostgreSQL 17 (Francfort, pooleur), Gmail. Déploiement : `npm run deploy:vercel` (copie les fichiers suivis par Git hors du dépôt puis `vercel deploy --prod`, pour éviter le contrôle de l'auteur du commit sur l'offre Hobby). Procédure et dépannage : [DEPLOIEMENT-VERCEL.md](DEPLOIEMENT-VERCEL.md). Migrations de production : `npm run migrate:prod` (Drizzle, sans drizzle-kit). Rôle applicatif Neon : `npm run neon:setup`. Contrôle en ligne : `npm run vercel:check -- <url>`.

### Variables d'environnement (validées par `src/server/env.ts`)

| Groupe | Variables | Notes |
|---|---|---|
| Application | `APP_URL`, `AUTH_SECRET` | HTTPS et secret solide exigés en production |
| Base | `DATABASE_URL`, `DB_POOL_MAX` | Rôle applicatif sans droit de contournement ; `DB_POOL_MAX=2` en serverless |
| E-mail | `EMAIL_TRANSPORT` (`file` ou `smtp`), `SMTP_URL`, `EMAIL_FROM`, `EMAIL_REPLY_TO`, `MAIL_DIR` | SMTP : TLS obligatoire hors réseau local |
| Inscription | `SIGNUP_MODE` (`open` ou `invite`), `INVITE_CODES` | Codes de 12 caractères au moins, exigés en mode `invite` |
| Tâches | `CRON_SECRET`, `REMINDERS_SCHEDULER` | Sans `CRON_SECRET`, les routes cron répondent 404 |
| PDF | `PDF_BROWSER_CHANNEL`, `PDF_BASE_URL`, `CHROMIUM_PACK_URL` | Navigateur local ou paquet Chromium allégé |
| IA | `AI_PROVIDER` (`mock` ou `claude`), `ANTHROPIC_API_KEY`, `AI_ALLOW_PAID_CALLS`, `AI_TASK_MODELS`, `AI_ALLOW_PREMIUM`, `AI_TOTAL_CAP_USD`, `AI_USER_DAILY_CALLS`, `AI_USER_DAILY_USD`, `AI_USER_MONTHLY_USD`, `AI_GLOBAL_MONTHLY_USD` | L'IA réelle exige `claude` + clé + `AI_ALLOW_PAID_CALLS=true` |
| Divers | `AUTH_RATE_LIMIT` | Limite d'authentification |

Production actuelle : IA réelle, `AI_TOTAL_CAP_USD=0.65`, 100 appels par jour et par compte (limite commune à toutes les fonctions d'IA), 0,50 $/jour et 0,65 $/mois par compte (6 appels, 0,10 $ et 0,30 $ avant le 16 décembre 2026), `SIGNUP_MODE=invite`. Les valeurs sensibles sont des variables sensibles Vercel (non relisibles).

## 4. Base de données

21 tables (diagramme : [DIAGRAMMES.md §3](cloture/DIAGRAMMES.md)). Schéma dans `src/server/db/schema.ts`, migrations dans `drizzle/`.

- **Rôles** : `smartcv_owner` (propriétaire, migrations) et `smartcv_app` (application : ni propriétaire, ni super-utilisateur, ni `BYPASSRLS`).
- **RLS forcée** sur les 13 tables à données personnelles : `ENABLE` et `FORCE ROW LEVEL SECURITY`, politique `user_id = current_setting('app.user_id')`.
- **Accès** : tout passe par `withUser(userId, (tx) => …)` qui ouvre une transaction et exécute `set_config('app.user_id', …, true)` ; sans cela, aucune ligne n'est visible.
- **Tables d'authentification** (`user`, `session`, `account`, `verification`, `two_factor`, `rate_limit`) : hors RLS par construction (better-auth les lit avant de connaître l'utilisateur) ; justification et risques résiduels dans [DECISIONS.md](DECISIONS.md) (« Tables d'authentification »).
- **Verrous** : uniquement `pg_advisory_xact_lock`, compatibles avec un pooleur de connexions.
- **Index** : composite `(user_id, date)` sur chaque table affichée par date.
- **Suppression** : `ON DELETE CASCADE` depuis `user` ; `audit_log` en `SET NULL` (journal anonymisé).
- **Contenu du CV** : colonne `content` en JSON validée par Zod (`src/features/cv/validation.ts`).

## 5. Authentification et accès

- `src/server/auth/auth.ts` configure better-auth : e-mail + mot de passe, plugin `emailOTP` (codes à 6 chiffres hachés, 10 min, 3 essais) et `twoFactor` (TOTP, codes de secours). `revokeSessionsOnPasswordReset` est activé.
- **Invitation** : un hook `before` refuse l'inscription (`INVITE_INVALID`) si le code ne correspond pas (hachage SHA-256 et `timingSafeEqual`).
- **Cookies** : préfixe `smartcv`, `HttpOnly`, `Secure` en production, `SameSite=Lax`.
- **Limitation de débit** : par compte et par appareil (`throttle.ts`, `known-device.ts`), état en base.
- `proxy.ts` : redirige les visiteurs non connectés et pose les en-têtes (CSP à nonce `strict-dynamic`, HSTS, COOP, CORP, Permissions-Policy, anti-encadrement).
- Réponse identique pour « mot de passe oublié » que le compte existe ou non (anti-énumération).

## 6. Moteur d'IA (`src/server/ai`)

| Module | Rôle |
|---|---|
| `tasks.ts` | Les 8 fonctions (correct, improve, summary, adapt, letter, questions, feedback, bilan) : consigne, schéma de sortie, simulateur |
| `routing.ts` | Modèle par fonction : Haiku 5.5 (correct, improve, adapt), Sonnet 5.5 (les autres) ; `AI_TASK_MODELS` pour déroger, Opus interdit sans `AI_ALLOW_PREMIUM` |
| `provider.ts` | Interface `Provider` : simulateur ou Claude. Pas de reprise après délai dépassé (éviter la double facturation), reprise unique sur 429/529. Aucun repli automatique vers un autre modèle |
| `service.ts` | Orchestration : accord de l'utilisateur, verrou par compte, quotas, cache des demandes identiques, appel, gardes, enregistrement |
| `budget.ts`, `pricing.ts` | Réservation du coût maximal avant l'appel, comptage réel après, plafonds jour/mois/global ; tarifs par modèle |
| `guard.ts` | Contrôle des sorties : format, inventions, chiffres gonflés, adresses ou balises étrangères au CV |
| `redact.ts` | Expurgation avant envoi : ni nom, ni e-mail, ni téléphone, ni ville, ni photo ; noms d'établissements retirés |
| `errors.ts` | Codes d'erreur typés (BUSY, CONFIG, REFUSED, INVALID_OUTPUT, TIMEOUT…) traduits en messages clairs |

Les données utilisateur sont encadrées par `<donnees>` avec `<` échappé (anti-injection de consigne). Détails et mesures : [IA.md](IA.md), [EVALUATION-IA.md](EVALUATION-IA.md), [PROTOCOLE-IA.md](PROTOCOLE-IA.md).

## 7. Exports et import

- **PDF** (`pdf.ts`, `pdf-browser.ts`) : un navigateur sans interface charge `/impression/…` avec le cookie de l'utilisateur, ce qui rejoue les contrôles d'accès, et produit un PDF A4. En serverless : `@sparticuz/chromium-min` (paquet téléchargé au premier usage). 2 exports simultanés au plus par compte.
- **Word** (`docx.ts`) : génération directe avec la bibliothèque `docx`.
- **Import** (`/api/import`, `extract.ts`, `scripts/extract.mjs`) : contrôle du type, de la taille et de l'origine ; extraction dans un processus séparé (PDF : `unpdf` ; Word : lecture du .docx ; OCR : `tesseract.js` français, 3 pages, 90 s) ; reconnaissance des rubriques par règles ; aucun fichier conservé tel quel.
- **Photo** (`photo.ts`) : validation, recadrage et recompression avec `sharp`, stockée en base (`cv_photo`).

## 8. Tâches planifiées et e-mails

- Vercel Cron : `/api/cron/rappels?mode=quotidien` à 06:00 UTC et `/api/cron/purge` à 03:30 UTC (`vercel.json`). Protégées par `CRON_SECRET` (404 s'il est absent, 401 s'il est faux, comparaison à temps constant).
- `reminders.ts` : calcule les avis dus (`notices.ts`), n'écrit qu'une fois par (candidature, genre, échéance) (`reminder_sent`), plafonne à 10 e-mails par compte et par jour, exige le consentement, joint un lien de désabonnement signé (HMAC).
- `purge.ts` : suppression des éléments expirés (sessions, codes de vérification, compteurs de limitation).
- Hors Vercel, des minuteries du serveur (`instrumentation.ts`) jouent le même rôle ; elles sont désactivées sur Vercel.

## 9. Journalisation, audit, erreurs

- `log.ts` : journaux JSON structurés, sans pile d'appels, avec masquage des e-mails, clés, jetons, adresses de connexion et longues suites de chiffres.
- `audit.ts` : événements de sécurité sans contenu personnel (connexion, changements) dans `audit_log`.
- Pages d'erreur dédiées : `error.tsx`, `global-error.tsx`, `not-found.tsx`, `maintenance`, `hors-ligne`, `acces-refuse`.

## 10. Tests

| Niveau | Dossier | Lancement | Spécificités |
|---|---|---|---|
| Unitaires | `tests/unit` | `npm test` | Sans base |
| Intégration | `tests/integration` | `npm test` | Base `smartcv_test` réelle, mêmes rôles et RLS ; fournisseur IA simulé ou faux service HTTP local |
| Navigateur | `tests/e2e` | `npm run test:e2e` | Edge sur le build de production ; axe-core ; comptes créés par `tests/support/users.ts` |
| Visuel | `tests/` via `scripts/visual.mjs` | `npm run visual:check` | 92 captures comparées ; références dans `tests/approved` |
| En ligne | `scripts/vercel-check.mjs` | `npm run vercel:check -- <url>` | Avec `CHECK_EMAIL` et `CHECK_PASSWORD` : connexion et exports |

`npm run check` enchaîne maquettes intactes, ESLint, TypeScript, Vitest, build et Playwright. Aucun test automatique ne déclenche d'appel IA payant.

## 11. Exploitation

| Tâche | Commande ou lieu |
|---|---|
| Santé | `GET /api/health` → `{"status":"ok","database":"ok"}` |
| Journaux de production | `npx vercel logs` ou tableau de bord Vercel |
| Dépense IA | table `ai_budget` (cumul) et `ai_usage` (détail), écran Profil |
| Couper l'IA immédiatement | `AI_ALLOW_PAID_CALLS=false` puis redéploiement |
| Révoquer la clé IA | console Anthropic, puis remplacer `ANTHROPIC_API_KEY` |
| Changer les codes d'invitation | variable `INVITE_CODES` puis redéploiement |
| Sauvegarde et test de restauration | `npm run backup`, `npm run restore:test` (local) |
| Rotation du secret d'authentification | `AUTH_SECRET` ; les sessions existantes sont invalidées |

## 12. Pour faire évoluer le projet

- **Ajouter une fonction d'IA** : déclarer la tâche dans `tasks.ts` (consigne, schéma, simulateur), son modèle dans `routing.ts`, ses gardes dans `guard.ts`, son tarif prévisionnel dans `pricing.ts`, puis l'écran et un test d'intégration.
- **Ajouter une table personnelle** : colonne `user_id` avec cascade, migration avec RLS forcée et politique, ajout au test d'isolement et à l'export RGPD (le test `privacy` échoue sinon).
- **Ajouter un modèle de CV** : composant dans `features/templates`, option dans le créateur, rendu Word équivalent, références visuelles à approuver (`npm run visual:approve`).
- **Changer d'hébergeur** : seuls `pdf-browser.ts`, `next.config.ts`, `vercel.json`, `instrumentation.ts` et les variables dépendent de Vercel.
