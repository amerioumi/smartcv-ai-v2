# Performances : mesures de la phase 7

Mesures sur le **build de production** (`next start`), base PostgreSQL locale, IA simulée (aucun appel payant), machine de développement. Outils du dépôt : `npm run perf` (Edge, Performance API), `npm run load` (charge), `npm run exports:time` (PDF et Word). Lighthouse n'est pas installé (installation hors dépôt à votre décision) : les indicateurs mesurés sont ceux qu'il rapporte (FCP, LCP, CLS, TBT), relevés directement dans Edge. Mobile = processeur ralenti ×4, 4G (150 ms, 1,6 Mbit/s).

## 1. Chargement des pages

| Écran | TTFB | FCP | LCP | CLS | TBT | Poids |
|---|---|---|---|---|---|---|
| Accueil, ordinateur : avant | 22 ms | 1 160 ms | 1 160 ms | 0,006 | **816 ms** | 609 Ko |
| Accueil, ordinateur : après | 20 ms | 1 084 ms | 1 084 ms | 0,006 | **348 ms** | 785 Ko* |
| Accueil, mobile : avant → après | 152 ms | 840 → 812 ms | 1 608 → 1 552 ms | 0,017 | 110 → 191 ms | – |
| Écrans connectés, ordinateur | 13-18 ms | 100-220 ms | 180-290 ms | 0 | 0 ms | – |
| Écrans connectés, mobile | 310 ms | 920-1 000 ms | 1 600-1 700 ms | 0 | 90-105 ms | – |

\* Les poids « avant » et « après » ne sont pas comparables : la méthode de comptage a changé (octets réellement transférés au lieu de la taille déclarée). Le décor nocturne (572 Ko) en représente l'essentiel.

Seuils « bon » de Google : LCP ≤ 2,5 s, CLS ≤ 0,1, TBT ≤ 200 ms. Tout est dans le vert, y compris sur mobile ralenti, sauf le TBT de l'accueil sur ordinateur (348 ms) qui reste à surveiller.

**Cause trouvée et corrigée** : le rendu « verre liquide » (composant Lens) initialisait un canevas matériel au premier affichage : 740 ms de blocage sur l'accueil. Correctifs sans effet visuel : canevas logiciel (`willReadFrequently`) et calcul de la carte de déplacement limité à la bordure de 24 px (le reste est rempli d'un coup) : l'accueil passe de 816 à 348 ms de blocage. Une première version de ce correctif contenait une boucle infinie pour les éléments étroits ; elle a été détectée par la mesure et corrigée avant livraison.

**Reste possible (décision de votre part)** : le décor nocturne fait 3840 × 2560 px. Une version 1920 px pour les mobiles réduirait d'environ 400 Ko le poids mobile, mais changerait très légèrement le rendu des références visuelles validées : non fait sans votre accord.

## 2. Base de données

Chaque table filtrée par compte porte un index composite `(user_id, date)` correspondant à son tri d'affichage (cv, lettres, analyses, entretiens, candidatures, historique, usage IA, journal d'audit), plus les index de jointure (`application_event`, `cv_version`, sessions, comptes). La limitation de débit s'appuie sur une clé primaire. Aucune requête sans index n'a été trouvée dans les parcours mesurés ; à la fin de la charge, les pages restent à moins de 10 ms côté serveur pour un seul utilisateur.

## 3. Charge locale (aucun appel IA)

Utilisateurs virtuels parcourant au hasard les 9 écrans (70 % connectés), sur un serveur unique à un processus, base locale partagée avec les tests.

| Utilisateurs simultanés | Débit | Erreurs | p50 | p95 (écrans connectés) |
|---|---|---|---|---|
| 1 | 136 req/s | 0 | 4-9 ms | 6-13 ms |
| 10 | 168 req/s | 0 | 44-73 ms | 54-90 ms |
| 40 | 172 req/s | 0 | 85-398 ms | 115-473 ms |

Le débit plafonne autour de 170 requêtes par seconde (un cœur) : à 40 utilisateurs qui enchaînent les pages sans pause, le p95 reste sous 0,5 s, sans erreur. Un utilisateur réel génère une page toutes les quelques secondes : ce niveau correspond à plusieurs centaines d'utilisateurs actifs. Au-delà, ajouter un second processus (même base).

## 4. Exports

| Export | Taille | 1re demande | Médiane | Simultanés (6 du même compte) |
|---|---|---|---|---|
| PDF | 162 Ko | 2 246 ms (démarrage du navigateur) | 678 ms | 2 acceptés, 4 refusés (503) en 1,4 s |
| Word | 197 Ko | 145 ms | 56 ms | – |

Le démarrage à froid du navigateur PDF pèse sur la première demande. Pistes (non faites) : préchauffage au démarrage du serveur.

## 5. Reproduire

```
npm run build
node .local/logs/srv3200.cjs        # serveur de test (voir docs/PRODUCTION.md pour un démarrage normal)
npm run load -- http://127.0.0.1:3200 40 15
npm run perf
npm run exports:time
```
