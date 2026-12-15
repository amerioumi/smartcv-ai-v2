# Phase 8 (révisée) : déploiement gratuit et finalisation académique

Étude du 15 décembre 2026. SmartCV AI est un projet **académique** : l'objectif est qu'un professeur puisse tester toutes les fonctions, sans aucune dépense. Rien n'a été créé, souscrit, modifié ni déployé. Les chiffres viennent des pages officielles des fournisseurs, lues par recherche web ce jour ; les points que je n'ai **pas pu confirmer** sont marqués ⚠ et doivent être vérifiés à l'ouverture du compte.

## 1. Ce que l'application exige (contraintes techniques réelles)

| Besoin | Réalité dans le code |
|---|---|
| Exports PDF | Chromium (Playwright) piloté par le serveur : ≈ 300 à 500 Mo de mémoire, démarrage à froid 2 s ; le PDF se rend en rappelant l'application elle-même (`PDF_BASE_URL`) avec le cookie de l'utilisateur |
| OCR | tesseract.js (WebAssembly, données françaises 6,7 Mo, noyau jusqu'à 44 Mo installés), 3 pages et 90 s au plus |
| PostgreSQL | Persistant, avec **rôles distincts** et sécurité par ligne forcée ; verrous `pg_advisory_xact_lock` et `set_config(..., true)` : tous **limités à la transaction**, donc compatibles avec un pooleur de connexions |
| Tâches de fond | **pg-boss n'est pas utilisé** : il figure seulement dans ARCHITECTURE.md comme choix initial, jamais implémenté. Les tâches réelles sont deux minuteries dans `instrumentation.ts` (purge horaire, rappels toutes les 10 min) et la route `POST /api/cron/rappels` déjà protégée par `CRON_SECRET` |
| E-mails | Nodemailer en SMTP (`EMAIL_TRANSPORT=smtp`) : vérification du compte et réinitialisation du mot de passe |
| IA | Appels HTTPS vers Anthropic, quotas et plafonds enregistrés **en base** (valables avec plusieurs instances) |

## 2. Le point bloquant commun : les e-mails

Pour un envoi réel vers n'importe quelle adresse (celle du professeur), il faut d'ordinaire un **domaine** que vous contrôlez. Vous refusez d'en acheter un :

- **Resend** (gratuit : 100 e-mails par jour, 3 000 par mois) : sans domaine vérifié, l'expéditeur `onboarding@resend.dev` n'écrit **qu'à l'adresse de votre propre compte** ; le professeur ne recevrait rien ([doc](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain)).
- **Brevo** (gratuit : 300 e-mails par jour) : une adresse Gmail ne peut pas être authentifiée et Brevo la remplace par une adresse Brevo ; l'envoi transactionnel demande aussi une activation, liée à un domaine vérifié ([doc](https://help.brevo.com/hc/en-us/articles/14925263522578-Prepare-for-Gmail-and-Yahoo-s-new-sender-requirements)).
- **Render gratuit** bloque en plus les ports SMTP 25, 465 et 587 depuis septembre 2025 : il faut une API HTTP ([annonce](https://render.com/changelog/free-web-services-will-no-longer-allow-outbound-traffic-to-smtp-ports)).

Solutions réalistes, sans achat :
1. **Gmail avec mot de passe d'application** (compte Gmail dédié au projet, validation en deux étapes) : gratuit, aucun domaine, écrit à n'importe qui, environ 500 destinataires par jour (⚠ chiffre de ma connaissance, non revérifié ce jour). Nodemailer le supporte déjà (`smtps://…@smtp.gmail.com:465`). Limite : l'expéditeur est une adresse gmail.com ; les messages peuvent arriver dans les courriers indésirables, et le mot de passe d'application est un secret à protéger.
2. **Domaine gratuit via le [GitHub Student Developer Pack](https://education.github.com/pack)** (un nom de domaine gratuit pour un an est annoncé, avec les partenaires qui changent ⚠) : il permettrait Resend ou Brevo avec une vraie authentification (SPF, DKIM). Aucun achat de votre part, mais il faut être vérifié comme étudiant.
3. Un domaine ou une adresse fournis par votre établissement : à demander.

## 3. Comparatif des hébergements

| Option | Gratuité vérifiée | Compatibilité avec notre architecture | Verdict |
|---|---|---|---|
| **Vercel Hobby** | Gratuit, usage non commercial et personnel ([règles](https://vercel.com/docs/limits/fair-use-guidelines)) ; pas de carte | Fonctions serverless : durée jusqu'à 300 s (⚠ pages divergentes) ; paquet limité à 250 Mo décompressés, donc Chromium complet **impossible**, il faut une version allégée (`@sparticuz/chromium-min`, démarrages à froid de 10 à 20 s signalés) ; **cron : une fois par jour au maximum** ([doc](https://vercel.com/docs/cron-jobs/usage-and-pricing)) ; pas de processus permanent | Faisable avec adaptations moyennes |
| **Render (service web gratuit)** | 750 h par mois, mise en veille après 15 min, réveil ≈ 1 min ; **512 Mo / 0,1 CPU** ([doc](https://render.com/docs/free)) | Chromium + Next.js dans 512 Mo et 0,1 CPU : exports PDF très lents ou arrêtés par manque de mémoire ; SMTP bloqué ; sa base PostgreSQL gratuite **expire après 30 jours, sans sauvegarde** ([annonce](https://render.com/changelog/free-postgresql-instances-now-expire-after-30-days-previously-90)) | **À écarter** |
| **Neon (PostgreSQL)** | Gratuit sans carte : 100 CU-heures par mois et 1 Go par projet (⚠ chiffres 2026 divergents selon les pages), veille après 5 min, réveil en quelques centaines de ms ([doc](https://neon.com/docs/introduction/free-plan)) | PostgreSQL standard : rôles, sécurité par ligne, verrous de transaction, migrations : **compatible** ; 1 Go suffit largement à une démonstration | **Bon choix de base de données** |
| **Supabase (PostgreSQL)** | 500 Mo par projet, 2 projets ; **projet mis en pause après 7 jours sans activité** ([doc](https://supabase.com/docs/guides/platform/pausing-projects)) | Compatible, mais la pause d'une semaine est un piège pour un professeur qui teste plus tard | Possible, moins adapté que Neon |
| **Hugging Face Spaces (Docker)** | « CPU Basic » : 2 vCPU et **16 Go**, gratuit, veille après 48 h, disque **non persistant** ([doc](https://huggingface.co/docs/hub/en/spaces-overview)) ; ⚠ la doc indique aussi que les Spaces exécutant du calcul demandent un plan payant, et des utilisateurs signalent que les Spaces Docker gratuits sont restreints : **à vérifier sur votre compte** | Si disponible : notre conteneur tel quel (Chromium, OCR, planificateur), base externe (Neon) | **Meilleur ajustement technique, disponibilité incertaine** |
| **Oracle Cloud Always Free** | Machine ARM jusqu'à 4 cœurs et 24 Go ([doc](https://docs.oracle.com/iaas/Content/FreeTier/resourceref.htm)) ; mais réduction à 2 cœurs et 12 Go rapportée en 2026 ([InfoQ](https://infoq.com/news/2026/07/oracle-cloud-free-tier-limits/)) et récupération des machines inactives | Ajustement parfait (Docker Compose complet, PostgreSQL local, persistant). ⚠ Carte bancaire exigée à l'inscription d'après mes connaissances (non confirmé par la recherche) ; il faut aussi un nom d'hôte pour HTTPS | Excellent techniquement, **conditionné à la carte** |
| **Google Cloud Run** | Gratuité mensuelle (2 millions de requêtes, 180 000 vCPU-s, 360 000 Gio-s en facturation à la requête, [tarifs](https://cloud.google.com/run/pricing)) | Conteneur avec Chromium et OCR à l'aise (jusqu'à plusieurs Go), mise à zéro inactive ; cron via Cloud Scheduler | ⚠ Demande un compte de facturation (carte) : **hors de vos exigences** |
| **Koyeb** | 1 instance gratuite 512 Mo / 0,1 CPU, veille après 1 h ([doc](https://www.koyeb.com/docs/reference/instances)) ; ⚠ une retenue bancaire est signalée depuis 2026 | Même limite mémoire que Render | À écarter |
| **Azure for Students** (via le Student Pack) | 100 $ de crédits, sans carte ([pack](https://education.github.com/pack)) ; ⚠ activation parfois difficile ; les crédits expirent (12 mois) | Une petite machine virtuelle (≈ 15 à 30 $ par mois) pour Docker Compose : environ 3 à 6 mois d'usage | Gratuit tant que durent les crédits, **pas permanent** |
| **Votre PC + tunnel** (Cloudflare Tunnel ou équivalent) | Gratuit | Tout fonctionne déjà en local (PostgreSQL, Edge, OCR) ; il faut laisser le PC allumé pendant le test, et l'adresse publique est temporaire | Secours pour une démonstration en direct |

## 4. Recommandation

**Architecture recommandée (zéro carte, zéro achat) : Vercel Hobby (application) + Neon (PostgreSQL) + Gmail avec mot de passe d'application (e-mails, ou Resend avec le domaine gratuit du Student Pack si vous l'obtenez).**

Pourquoi : c'est la seule combinaison dont **chaque élément est gratuit, sans carte, documenté officiellement et sans clause de veille longue**, et dont l'usage « projet personnel non commercial » correspond à votre cas. Les trois contraintes (Chromium, rappels, URL interne) se résolvent par des adaptations connues.

**Alternative à tester en premier** si vous acceptez une vérification de 10 minutes : **un Space Docker gratuit chez Hugging Face + Neon**. C'est la voie qui demande **le moins de changements** (notre Dockerfile, Chromium complet, OCR, planificateur intégré). Elle n'est retenue qu'à condition que votre compte autorise les Spaces Docker gratuits ; sinon on passe à Vercel. (Le disque non persistant n'est pas un problème : toutes les données sont en base.)

**Secours pour le jour du test** : exécution locale avec tunnel, sans rien changer.

## 5. Adaptations techniques pour l'option recommandée (Vercel + Neon)

Aucune n'est faite : elles dépendent de votre validation.

1. **Base** : base Neon, rôles `smartcv_owner` et `smartcv_app` recréés (script prévu), migrations par `scripts/migrate-prod.mjs`, adresse **poolée** pour l'application et directe pour les migrations ; réduire `max` du pool (1 à 3 par fonction).
2. **PDF** : remplacer le Chromium de Playwright par `@sparticuz/chromium-min` avec `playwright-core` sur Vercel (détection de l'environnement), `PDF_BASE_URL` = adresse publique du déploiement (la fonction se rappelle elle-même), plafond de 2 exports simultanés conservé. Risque principal : démarrage à froid de plusieurs secondes et mémoire (à mesurer ; mémoire configurable, 2 Go au maximum sur Hobby ⚠). Word n'est pas concerné.
3. **OCR** : tesseract.js en fonction serverless : inclure le noyau et la langue française dans le paquet (≈ 15 à 20 Mo utiles), chemins explicites ; 3 pages et 90 s tiennent dans la limite de durée. À mesurer.
4. **Tâches de fond** : retirer les minuteries d'`instrumentation.ts` en production serverless ; deux **crons quotidiens** Vercel (rappels : route existante ; purge : nouvelle route) protégés par `CRON_SECRET`. Les rappels passent de « toutes les 10 min » à « une fois par jour », suffisant pour des relances et rendez-vous à la veille ou le matin. Le plafond « 10 e-mails par jour » et l'idempotence restent valables.
5. **E-mails** : `EMAIL_TRANSPORT=smtp`, `SMTP_URL=smtps://compte%40gmail.com:MOT_DE_PASSE_APPLICATION@smtp.gmail.com:465`, `EMAIL_FROM` identique au compte. ⚠ À tester depuis Vercel.
6. **IA** : inchangée (HTTPS) ; clé dans les variables d'environnement Vercel, jamais dans le dépôt ; plafonds stricts renforcés pour le professeur (voir section 6).
7. **Variables** : APP_URL = adresse `*.vercel.app` (HTTPS fourni, aucun domaine à acheter), `NODE_ENV=production`, secrets générés.
8. **Documentation** : corriger ARCHITECTURE.md (pg-boss non utilisé), ajouter un guide de déploiement pas à pas et le dossier à remettre au professeur.

Le design Horizon Liquid Glass, les fonctions et les tests ne changent pas.

## 6. Quotas stricts pour l'IA réelle (proposition)

- Les crédits Anthropic existants sont dépensés **uniquement par vous** : clé dans les variables du fournisseur, plafond global (`AI_TOTAL_CAP_USD`) à fixer par vous, par exemple 2 à 3 $, et plafonds par compte (`AI_USER_DAILY_CALLS` de 5 à 10, `AI_USER_DAILY_USD`, `AI_USER_MONTHLY_USD` de quelques cents).
- Pas d'inscription ouverte à tout Internet : option d'**invitation** (liste blanche d'adresses, ou un code d'accès à donner au professeur) pour que personne d'autre ne puisse épuiser le plafond ni envoyer des e-mails depuis votre compte. À valider : c'est une petite fonction à ajouter.
- Vous gardez la main : limite configurable, désactivation immédiate en passant `AI_ALLOW_PAID_CALLS=false`.

## 7. Plan de la phase 8 révisée (après votre validation)

1. Vous choisissez l'option (Vercel + Neon recommandée, ou essai Hugging Face d'abord).
2. Je prépare les adaptations dans le dépôt (aucun compte externe) et les teste en local, y compris un mode « serverless simulé ».
3. Vous créez les comptes (Neon, Vercel, Gmail dédié, éventuellement Hugging Face) : je vous donne le pas à pas ; **je ne crée aucun compte à votre place**.
4. Déploiement de préproduction, essais des e-mails, du PDF, de l'OCR, de l'IA (avec votre accord pour tout appel payant).
5. Dossier pour le professeur : adresse, compte de démonstration, guide de test des fonctions, limites connues, rapport de sécurité et de performances.
6. Clôture académique : mises à jour d'ETAT.md, DECISIONS.md et du rapport final.

## 8. Risques résiduels de l'option gratuite

- Les offres gratuites changent : vérifier les pages officielles à l'ouverture des comptes.
- Gmail peut limiter ou suspendre un envoi jugé suspect ; prévoir quelques essais avant la date du test.
- Démarrage à froid : la première exportation PDF peut prendre de 5 à 20 s.
- Neon se met en veille après 5 minutes : première requête un peu plus lente.
- Aucune sauvegarde automatique garantie sur le plan gratuit : exporter la base (`npm run backup`) avant la présentation.
