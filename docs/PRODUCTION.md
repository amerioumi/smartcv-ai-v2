# Mise en production : préparation

Rien n'a été souscrit, acheté ni déployé. Cette page décrit comment le faire, quand vous déciderez. Les fichiers Docker ne sont **pas testés** (Docker n'est pas installé sur la machine de développement) : les valider sur un serveur de préproduction.

## 1. Environnements

| | Développement | Test | Production |
|---|---|---|---|
| Fichier | `.env` (généré par `npm run db:init`) | variables posées par Playwright/Vitest | `.env.production` + `.env.admin` (modèle : deploy/env.production.example) |
| Base | smartcv_dev | smartcv_test | smartcv (rôles distincts) |
| E-mails | outbox (dossier local) | outbox | SMTP réel |
| IA | simulateur ou Claude plafonné à 1 $ | simulateur imposé | simulateur tant que vous n'avez pas décidé |
| HTTPS | non | non | **obligatoire** : l'application refuse de démarrer sans HTTPS ni secret solide |

Rôles PostgreSQL : `smartcv_owner` (migrations, propriétaire du schéma), `smartcv_app` (exécution, sans droit de contourner la sécurité par ligne), `smartcv_backup` (lecture seule, contourne la sécurité par ligne pour pouvoir tout sauvegarder). Création : deploy/init-roles.sh.

## 2. Déploiement avec Docker (serveur unique)

1. Serveur Linux avec Docker et Docker Compose, ports 80 et 443 ouverts, nom de domaine pointant dessus (enregistrement A/AAAA).
2. Copier le dépôt, créer `.env.production`, `.env.admin` et `deploy/secrets/pg_superuser.txt` (modèle et commande de génération de secrets dans deploy/env.production.example).
3. `SMARTCV_DOMAIN=cv.exemple.fr docker compose up -d --build`. Le conteneur `migrate` applique les migrations, puis l'application démarre ; Caddy obtient et renouvelle le certificat HTTPS automatiquement.
4. Contrôle : `https://cv.exemple.fr/api/health` répond `{"status":"ok"}`.

Sécurité du conteneur : utilisateur non privilégié, système de fichiers en lecture seule, aucune capacité Linux, réseau interne sans accès direct à la base depuis Internet, route `/api/cron/*` masquée par le serveur frontal.

## 3. HTTPS, domaine, serveur frontal

Caddy (deploy/Caddyfile) : certificats Let's Encrypt automatiques, HTTP/2 et HTTP/3, compression, limite de corps de requête, journaux JSON. L'application ajoute HSTS dès que `X-Forwarded-Proto` vaut https. L'e-mail sortant demande en plus un enregistrement SPF/DKIM/DMARC chez le prestataire SMTP (sinon les messages iront en spam).

## 4. Sauvegarde et restauration

- Sauvegarde : `npm run backup -- backups/postgres 14` (pg_dump compressé, empreinte SHA-256, rotation à 14 jours). Dans Docker, le conteneur `backup` la lance chaque jour avec le rôle `smartcv_backup`.
- **Test de restauration** : `npm run restore:test` restaure la dernière archive dans une base jetable, vérifie l'empreinte, compare les effectifs de chacune des tables avec la source et le nombre de tables protégées par la sécurité par ligne, puis supprime la base jetable. **Exécuté avec succès le 15/12/2026** : 21 tables, 92 lignes, 13 tables à sécurité par ligne, effectifs identiques.
- Les archives contiennent des données personnelles : dossier hors Git, copie chiffrée **hors du serveur** (stockage objet ou autre machine). Cette copie hors site est à mettre en place (décision : prestataire).
- Restauration réelle : `pg_restore -d smartcv --clean --if-exists --no-owner archive.dump` avec le rôle propriétaire, application arrêtée.
- À répéter : un test de restauration par mois.

## 5. Mises à jour et retour en arrière

Mise à jour : sauvegarde manuelle → `git pull` → `docker compose build` → `docker compose up -d` (migrations automatiques) → contrôle `/api/health` et un parcours de connexion.

Retour en arrière : (1) `git checkout <étiquette précédente>` et reconstruire ; (2) si une migration a changé le schéma de façon incompatible, restaurer la sauvegarde faite juste avant (les migrations du dépôt sont additives, sauf la migration 0013 qui remet à faux les préférences de notification). Garder les trois dernières images (`docker image ls`).

## 6. Supervision et journaux

Journaux d'application en JSON (une ligne par événement : heure, niveau, portée, message masqué) sur la sortie standard, lisibles avec `docker compose logs app`. Aucune donnée personnelle ni secret n'y figure (masquage testé). `GET /api/health` pour la sonde de disponibilité (à brancher sur un service gratuit type UptimeRobot, ou celui de l'hébergeur). Suivi d'erreurs : le crochet `onRequestError` journalise chaque erreur ; un service dédié (Sentry, GlitchTip auto-hébergé) est une décision à prendre, car il envoie des données hors de votre serveur.

## 7. Comparatif d'hébergement (estimations à vérifier : tarifs relevés de mémoire, décembre 2026, hors taxes ; rien n'est souscrit)

| Option | Principe | Coût mensuel estimé | Avantages | Limites |
|---|---|---|---|---|
| **VPS européen** (Hetzner, Scaleway, OVH) + Docker Compose | Un serveur 2 vCPU / 4 Go, tout dedans (le moteur PDF veut ≥ 2 Go) | **5 à 12 €** (+ stockage objet pour les sauvegardes 1 à 3 €) | Coût bas, données en Europe, contrôle total, ce que ce dépôt prépare | Vous administrez : mises à jour système, sécurité, supervision |
| PaaS conteneur (Render, Railway, Fly.io) + base gérée | L'application en conteneur, PostgreSQL géré | **25 à 60 €** (service web 7-25 € + base 7-25 € + trafic) | Déploiement par Git, sauvegardes de la base incluses, peu d'administration | Plus cher ; le moteur PDF demande une instance ≥ 1-2 Go ; hébergement parfois hors UE (à vérifier pour le RGPD) |
| Vercel + base gérée (Neon, Supabase) | Hébergement serverless | **20 à 70 €** (Pro 20 $ par membre + base) | Mise en ligne très simple, CDN mondial | **Mal adapté** : exports PDF par navigateur (limites de taille et durée des fonctions), planificateur de rappels intégré inutilisable (pas de processus permanent), sécurité par ligne dépendante de la connexion directe |
| Serveur dédié ou cloud d'entreprise (AWS, GCP, Azure) | Architecture sur mesure | **60 à 200 € et plus** | Montée en charge, conformité avancée | Complexité et coût disproportionnés à ce stade |

**Recommandation** : un VPS européen avec ce Docker Compose (5-12 € par mois, plus sauvegardes hors site), en préproduction d'abord. Coûts variables à ajouter, hors hébergement : domaine (10-15 € par an), SMTP transactionnel (gratuit jusqu'à environ 3 000 e-mails par mois chez plusieurs prestataires, sinon 10-20 €), et l'IA (dépense plafonnée par vos limites : quelques centimes par CV optimisé d'après les essais, 0,34 $ pour 50 appels).

## 8. SMTP réel (vérification du compte et réinitialisation du mot de passe)

Code prêt : `EMAIL_TRANSPORT=smtp` et `SMTP_URL=smtps://…` (TLS obligatoire hors réseau local). Tant qu'aucun compte SMTP n'est souscrit, les messages restent dans le dossier outbox. À faire une fois le prestataire choisi : créer le domaine d'envoi (SPF, DKIM, DMARC), renseigner `SMTP_URL` et `EMAIL_FROM`, envoyer un message de test depuis un compte de préproduction.

## 9. Liste de contrôle avant la mise en production

**À faire par vous (décisions et achats)**
- [ ] Choisir l'hébergeur et souscrire le serveur ; acheter le domaine.
- [ ] Choisir et configurer le prestataire SMTP ; vérifier SPF/DKIM/DMARC.
- [ ] Décider d'activer l'IA réelle en production et de ses plafonds (AI_*).
- [ ] Choisir le stockage des sauvegardes hors serveur.
- [ ] Décider d'un suivi d'erreurs externe.
- [ ] Relire les mentions légales, la politique de confidentialité et les CGU avec un juriste (le contenu actuel est un projet).
- [ ] Décider d'un test d'intrusion externe.

**À faire sur le serveur de préproduction**
- [ ] `docker compose up -d --build` ; `/api/health` OK ; HTTPS valide (note A sur ssllabs).
- [ ] Créer un compte, vérifier l'e-mail, réinitialiser le mot de passe, activer la double authentification.
- [ ] Importer un CV, exporter en PDF et en Word, créer une candidature, activer les rappels et recevoir un e-mail.
- [ ] `npm run backup` puis `npm run restore:test` sur le serveur.
- [ ] Vérifier que la base n'est joignable que depuis le réseau interne et que `/api/cron/*` répond 404 depuis Internet.
- [ ] Test de charge sur la préproduction (`npm run load`).
- [ ] Exporter puis supprimer un compte (RGPD) et vérifier.

**Déjà vérifié par les tests automatiques**
- [x] Isolation des comptes, sécurité par ligne, export et suppression complets.
- [x] En-têtes de sécurité, CSP, limitation de débit, plafonds de dépense IA, concurrence.
- [x] Accessibilité WCAG 2.2 AA (axe, clavier, reflux 320 px), clair/sombre, ordinateur/tablette/mobile.
- [x] Sauvegarde et restauration d'une base (essai local).
- [x] Journaux sans donnée personnelle ni secret.
