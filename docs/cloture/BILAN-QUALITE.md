# Bilan des tests, de la sécurité et des performances

Synthèse de clôture. Les audits détaillés restent dans [SECURITE.md](../SECURITE.md), [PERFORMANCES.md](../PERFORMANCES.md) et [ACCESSIBILITE.md](../ACCESSIBILITE.md) ; les mesures ci-dessous distinguent ce qui a été mesuré **en local** de ce qui a été mesuré **en ligne**.

## 1. Tests

| Niveau | Outil | Nombre | Ce qui est vérifié |
|---|---|---|---|
| Unitaires | Vitest | 16 fichiers | Règles pures : score ATS, mots-clés, gardes de l'IA, routage et coûts, avis de candidatures, journaux, environnement, export Word, import |
| Intégration | Vitest + PostgreSQL réel | 14 fichiers | Isolement par ligne, authentification, invitation, CV, photo, import, analyses, IA (fournisseur simulé et faux service Claude), rappels, RGPD, empaquetage serverless |
| **Total Vitest** | | **321 tests, 32 fichiers** (306 en v2.0.0 + 15 de non-régression en v2.0.1) | Tous réussis |
| Parcours de navigateur | Playwright (Edge) sur le build de production | **87 tests** | Parcours utilisateurs complets, accessibilité (axe-core), clavier, en-têtes de sécurité, exports |
| Comparaison visuelle | Playwright | **92 captures** | Chaque écran, 3 formats (ordinateur, tablette, mobile) × 2 thèmes, contre les maquettes validées ou des références validées |
| Contrôle en ligne | `npm run vercel:check` | 16 contrôles (13 en v2.0.0 ; import et analyse ATS ajoutés en v2.0.1) | Santé, HSTS, CSP, anti-encadrement, inscription refusée sans invitation, crons protégés, boîte de développement absente, connexion, exports Word et PDF |
| Analyse statique | ESLint, `tsc` | – | 0 erreur |

Autres vérifications : empreintes SHA-256 des maquettes (le dossier `design-preview/` n'a jamais été modifié), parcours réel de confirmation et de réinitialisation par e-mail sur une vraie boîte Gmail, un appel IA réel en production.

**Fiabilité des tests.** Les tests d'intégration s'exécutent contre PostgreSQL avec les mêmes rôles et la même RLS qu'en production : une protection supprimée par erreur fait échouer un test.

## 2. Sécurité

Audit détaillé dans [SECURITE.md](../SECURITE.md). Résumé :

| Domaine | Mesure | État |
|---|---|---|
| Isolement des données | RLS forcée sur 13 tables, rôle sans droit de contournement, accès unique par `withUser` | Protégé, testé |
| Authentification | Cookies `HttpOnly`/`Secure`, codes hachés à usage unique, 3 essais, double authentification, limitation par compte et par appareil, révocation des sessions après réinitialisation | Protégé, testé |
| Inscription | Sur invitation, comparaison à temps constant | Testé, vérifié en ligne |
| Injections, XSS, CSRF, SSRF | Requêtes paramétrées, aucun HTML brut, CSP à nonce, vérification d'origine, aucune adresse fournie par l'utilisateur n'est téléchargée | Protégé |
| Secrets | Variables d'environnement validées au démarrage ; aucun secret dans Git (historique analysé : seule une fausse clé de test) ; variables sensibles chez Vercel ; clé IA absente des journaux | Vérifié |
| IA | Consentement, minimisation, cadre anti-injection, gardes sur les sorties, plafonds et réservation de coût, cache | Protégé, testé |
| Abus | 120 actions/min par compte, 2 PDF simultanés par compte, limites d'import | Testé |
| Données personnelles | Export complet, suppression en cascade vérifiée table par table, consentement explicite des rappels, journal anonymisé | Testé |
| Dépendances | `npm audit` en production : **4 vulnérabilités modérées**, toutes issues de `drizzle-kit` → `esbuild` (serveur de développement), absentes du code exécuté en production | Acceptées, documentées |

**Non fait :** test d'intrusion externe, analyse par un scanner dédié (type ZAP). Le risque résiduel, notamment la dépendance aux en-têtes du frontal et le filtrage des lettres, est détaillé dans la section 5 de [SECURITE.md](../SECURITE.md).

**Incidents pendant le projet :** une clé d'API a été exposée en cours de route ; elle a été remplacée par une nouvelle clé, et la révocation de l'ancienne se fait dans la console Anthropic (action de l'utilisateur, à confirmer avant la clôture). Les identifiants Gmail et la clé actuelle n'ont jamais été écrits dans Git ni affichés dans les journaux ; leurs fichiers de saisie temporaires ont été supprimés.

## 3. Performances

### Chargement des pages (build de production, local, mesures de la phase 7)

| Écran | LCP | CLS | TBT |
|---|---|---|---|
| Accueil, ordinateur | 1 084 ms | 0,006 | 348 ms (816 ms avant correction) |
| Accueil, mobile | 1 552 ms | 0,017 | 191 ms |
| Écrans connectés, ordinateur | 180-290 ms | 0 | 0 ms |
| Écrans connectés, mobile | 1 600-1 700 ms | 0 | 90-105 ms |

Seuils « bon » (Google) : LCP ≤ 2,5 s, CLS ≤ 0,1, TBT ≤ 200 ms. Tout est dans le vert sauf le TBT de l'accueil sur ordinateur (348 ms, à surveiller).

### Charge (local, 1 processus, sans IA)

| Utilisateurs simultanés | Débit | Erreurs | p95 (écrans connectés) |
|---|---|---|---|
| 1 | 136 req/s | 0 | 6-13 ms |
| 10 | 168 req/s | 0 | 54-90 ms |
| 40 | 172 req/s | 0 | 115-473 ms |

### Exports

| Export | Local | **En ligne (Vercel)** |
|---|---|---|
| PDF, 1er export | 2,2 s | **6,9 à 7,4 s** (démarrage du navigateur allégé) |
| PDF, suivants | 0,68 s (médiane) | **1,1 à 3,9 s** |
| Word | 56 ms | **0,1 à 0,5 s** |
| Import PDF texte | – | 1,3 s |
| Import PDF numérisé (OCR) | – | 4,7 s |

Autres mesures : réveil de la base en ligne 286 ms (première requête) ; en local, 6 exports PDF simultanés d'un même compte : 2 acceptés, 4 refusés proprement (503).

## 4. Accessibilité

axe-core (WCAG 2.0 à 2.2, niveaux A et AA) sur tous les écrans publics et privés, clair et sombre, ordinateur et mobile : **0 violation**. Parcours complet au clavier, lien d'évitement, fenêtres qui gardent le focus, reflux à 320 px sans défilement horizontal. Un audit manuel avec lecteur d'écran n'a pas été fait (voir [RECETTE-MANUELLE.md](RECETTE-MANUELLE.md) section F).

## 5. Conclusion

Les trois dimensions sont mesurées et documentées. Les écarts sont connus (TBT de l'accueil, démarrage à froid du PDF, absence de test d'intrusion externe) et sans conséquence pour l'usage visé.
