# Déploiement gratuit : Vercel Hobby + Neon + Gmail

Guide pas à pas, du dépôt à l'adresse que verra le professeur. **Rien n'a été créé ni déployé** : les comptes sont à ouvrir par vous (aucune carte bancaire, aucun achat). Les trois services sont utilisés dans leur offre gratuite, pour un projet non commercial. Vérifiez leurs pages officielles à l'ouverture : les quotas changent ([Vercel](https://vercel.com/docs/plans/hobby), [Neon](https://neon.com/docs/introduction/free-plan)).

## 0. Ce qui a été adapté dans le code (phase 8)

| Contrainte de Vercel Hobby | Adaptation |
|---|---|
| Pas de Chromium complet (paquet limité à 250 Mo) | Exports PDF : `@sparticuz/chromium-min` (Chromium 158 allégé) téléchargé au premier export de chaque instance, depuis l'archive officielle (`src/server/pdf-browser.ts`). En local, rien ne change : Edge ou Chromium de Playwright |
| Lecture des CV en processus séparé (PDF, Word, OCR) | Le script `scripts/extract.mjs` et ses paquets (sharp, unpdf, tesseract.js, données françaises) sont joints explicitement à la fonction `/api/import` (`next.config.ts`). **Test automatique** : le lecteur fonctionne avec les seuls fichiers joints, y compris l'OCR d'un PDF numérisé |
| Export Word | Bibliothèque JavaScript pure (`docx`) : aucune adaptation |
| Pas de processus permanent | Les minuteries (purge, rappels) sont désactivées sur Vercel ; deux **tâches planifiées quotidiennes** (`vercel.json`) appellent `/api/cron/purge` et `/api/cron/rappels` avec le secret `CRON_SECRET` |
| Une exécution par jour au plus | Rappels en mode quotidien : relance du jour, entretien **demain**, entretien **aujourd'hui** (le rappel « moins d'une heure avant » reste actif en local et sur un serveur, car il exige un passage fréquent) |
| Fonctions sans état, connexions courtes | Pool de connexions réglable (`DB_POOL_MAX`), délai d'attente de 8 s (réveil de Neon), connexions inactives fermées en 10 s ; verrous et contexte de sécurité par ligne **limités à la transaction** (compatibles avec le pooleur de Neon) |
| Site public : crédits d'IA et e-mails à protéger | **Inscription sur invitation** (`SIGNUP_MODE=invite`, `INVITE_CODES`) : sans code valable, aucun compte, aucun e-mail envoyé, aucun appel d'IA possible |
| Durée des fonctions | `maxDuration` : 60 s (actions IA, PDF), 120 s pour l'import avec OCR |
| Gmail | Même transport SMTP que prévu (TLS, délais) ; adresse `smtps://…@smtp.gmail.com:465` testée en lecture par un test unitaire |

Le design Horizon Liquid Glass, les fonctions, la double authentification, la sécurité par ligne et le fonctionnement local sont **inchangés** (tous les tests existants passent).

## 1. Compte Gmail dédié (e-mails réels)

1. Créez un compte Gmail réservé au projet (n'utilisez pas votre adresse personnelle).
2. Activez la **validation en deux étapes** (Compte Google → Sécurité).
3. Créez un **mot de passe d'application** (Sécurité → Mots de passe des applications) : 16 lettres.
4. Notez-le comme secret : il ne va que dans la variable `SMTP_URL` de Vercel, jamais dans Git ni dans une conversation.

Adresse SMTP : `smtps://compte.smartcv%40gmail.com:abcd%20efgh%20ijkl%20mnop@smtp.gmail.com:465` (le `@` du compte s'écrit `%40`, les espaces `%20`). `EMAIL_FROM` doit être l'adresse du compte. Gmail limite les envois (de l'ordre de 500 destinataires par jour pour un compte gratuit, ⚠ à vérifier) : très au-delà d'une démonstration. Les messages peuvent atterrir dans les indésirables : prévenez le professeur de regarder ce dossier.

## 2. Base Neon

1. Créez un compte sur neon.com (sans carte), un projet, région **Europe (Frankfurt)**, PostgreSQL 17.
2. Dans « Connect », copiez deux adresses du rôle propriétaire : **directe** (sans « pooler ») et **poolée** (avec « -pooler »).
3. Depuis votre machine, dans le dossier du projet (la valeur reste dans le terminal, rien n'est enregistré) :

```
$env:DATABASE_ADMIN_URL = "<adresse directe du propriétaire>"
npm run neon:setup      # crée le rôle smartcv_app (sans contournement de la sécurité par ligne) et affiche son adresse
npm run migrate:prod    # applique les 14 migrations avec le propriétaire
```

4. Remplacez dans l'adresse affichée l'hôte par l'hôte **poolé** : c'est votre `DATABASE_URL`.

Les protections existantes sont celles du local : sécurité par ligne forcée sur 13 tables, application sans droit de propriétaire. Le plan gratuit n'offre pas de sauvegarde garantie : exportez la base avant la présentation (`npm run backup` avec un rôle de lecture, voir PRODUCTION.md).

## 3. Projet Vercel

1. Poussez le dépôt sur GitHub (privé), puis sur vercel.com : « Add New → Project », importez le dépôt, plan **Hobby**, framework Next.js détecté. `vercel.json` fixe la région (Francfort) et les deux tâches planifiées.
2. Avant le premier déploiement, saisissez les variables de [deploy/env.vercel.example](../deploy/env.vercel.example) (Settings → Environment Variables → Production). `AUTH_SECRET`, `CRON_SECRET` : 32 caractères aléatoires au moins ; `INVITE_CODES` : un code d'au moins 12 caractères par personne invitée.
3. Déployez. Notez l'adresse `https://….vercel.app`, mettez-la dans `APP_URL`, puis **redéployez** (obligatoire : elle sert aux liens des e-mails, à la vérification d'origine et aux PDF).
4. Si l'adresse demande une connexion Vercel, désactivez « Vercel Authentication » pour la production (Settings → Deployment Protection) : le moteur PDF rappelle l'application par cette adresse.

## 3 bis. Déploiement réalisé le 15/12/2026 (état réel)

Le projet est en ligne à **https://smartcv-ai-v2.vercel.app** (dépôt privé GitHub `amerioumi/smartcv-ai-v2`, projet Neon `smartcv-ai` à Francfort, projet Vercel `smartcv-ai-v2`, plan Hobby). Mises en place par les CLI officielles (gh, neonctl, vercel), sans aucun secret dans Git. Constats et corrections faits en ligne :

- `playwright-core` doit être joint tel quel aux routes PDF (il lit `browsers.json`) ; clés de routes écrites en glob (`/api/cv/*/pdf`) car les crochets de `[id]` sont des classes de caractères.
- Le noyau de reconnaissance de caractères doit être joint en entier : le processeur de Vercel choisit la variante « relaxedsimd ».
- Vercel Hobby refuse les déploiements dont l'auteur du commit n'est pas membre de l'équipe : `npm run deploy:vercel` envoie les fichiers suivis par Git depuis une copie sans dossier `.git`.
- Les erreurs du lecteur de fichiers sont désormais journalisées (masquées) : `npx vercel logs --environment production --query 'level:error'`.
- Gmail : la connexion SMTP depuis Vercel atteint bien smtp.gmail.com:465 (le serveur a répondu « identifiants refusés » aux valeurs provisoires) : **Gmail est configuré** (mot de passe d'application posé en variable sensible `SMTP_URL`, identifiants acceptés par Gmail). Parcours vérifié en ligne avec une adresse jetable : inscription avec code d'invitation, envoi du code de confirmation, confirmation du compte, connexion, demande de réinitialisation, nouveau mot de passe (l'ancien est refusé). Les codes à usage unique étant stockés hachés, le test a substitué un code connu en base ; la livraison dans la boîte reste à constater visuellement. Comptes de test supprimés.

Mesures en ligne (compte de test, sans IA) : export Word 0,1 à 0,5 s ; PDF 7,4 s au premier export puis 3,9 s ; import d'un PDF texte 1,3 s ; OCR d'un PDF numérisé 4,7 s.

## 4. Contrôle du déploiement (sans IA)

```
npm run vercel:check -- https://….vercel.app
```

Il vérifie : base joignable, en-têtes de sécurité, inscription refusée sans invitation, tâches planifiées protégées, boîte de développement absente. Avec un compte déjà créé, vérifié et sans double authentification (`CHECK_EMAIL`, `CHECK_PASSWORD`), il teste aussi la connexion, l'export **Word** et l'export **PDF** (Chromium allégé) avec leurs durées. Créez ce compte via l'inscription avec un code d'invitation, en lisant l'e-mail de confirmation dans la boîte Gmail du destinataire.

Premier export PDF d'une instance : de 5 à 20 s (téléchargement du Chromium). Les suivants : 1 à 3 s.

## 5. IA réelle avec quotas stricts

Tant que `AI_PROVIDER=mock`, aucun crédit n'est utilisé. Pour l'activer (vous seul, après le contrôle) : `AI_PROVIDER=claude`, `AI_ALLOW_PAID_CALLS=true`, `ANTHROPIC_API_KEY=…`, puis redéployer. Plafonds du fichier d'exemple : 1 $ au total (`AI_TOTAL_CAP_USD`), 100 demandes, 0,50 $ par jour et 0,65 $ par mois par compte, 0,65 $ par mois pour toute l'application (valeurs de production depuis le 16 décembre 2026 ; le fichier d'exemple les reprend). Ces compteurs sont **enregistrés dans la base Neon** : une base neuve repart de zéro (les 0,3371 $ déjà dépensés en local n'y figurent pas). Les modèles restent Haiku 5.5 et Sonnet 5.5, sans Opus. Pour couper tout de suite : `AI_ALLOW_PAID_CALLS=false` et redéployer. Fixez aussi une limite de dépense dans la console Anthropic comme filet de sécurité.

## 6. Donner l'accès au professeur

Transmettez l'adresse, un code d'invitation, et le guide de test (à rédiger en fin de phase). Ne partagez le code qu'avec lui.

## 7. Limites connues de l'offre gratuite

- Première requête après une période d'inactivité : 1 à 3 s de plus (réveil de Neon), puis normal.
- Rappels par e-mail : un passage par jour (vers 7 h, heure de Paris), au lieu de toutes les 10 minutes.
- Le plan Hobby peut être suspendu en cas de dépassement de ses quotas (30 jours d'attente) : le trafic d'une démonstration en reste très loin.
- Le Chromium allégé n'a pas pu être exécuté ici (Windows) : la configuration est vérifiée par des tests, mais le **premier vrai export PDF sur Vercel est le point à contrôler** avec `npm run vercel:check`.
- Le téléchargement de Chromium dépend de GitHub : en cas de panne, définissez `CHROMIUM_PACK_URL` vers une copie hébergée ailleurs.

## 8. Mise à jour, retour en arrière

Chaque `git push` crée un déploiement. Retour en arrière : Vercel → Deployments → « Promote to Production » sur le déploiement précédent. Changement de schéma : `npm run migrate:prod` **avant** de promouvoir le nouveau code (les migrations du dépôt sont additives).
