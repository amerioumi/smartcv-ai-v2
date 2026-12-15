# Sécurité : audit de la phase 7

Audit du code et des dépendances, réalisé le 15 décembre 2026 sur la branche main. Les corrections sont couvertes par des tests automatisés (références entre parenthèses).

## 1. Périmètre et méthode

Revue du code serveur (actions, routes API, authentification, base, IA, e-mails, exports), des en-têtes, des dépendances (`npm audit`) et de la configuration. Chaque risque OWASP Top 10 a été traité par une revue du code concerné, puis, quand c'était possible, par un test qui échoue si la protection disparaît.

## 2. Résultats par risque

| Risque | État | Constat et protection | Preuve |
|---|---|---|---|
| Contrôle d'accès, IDOR | Protégé | Sécurité par ligne PostgreSQL (RLS **forcée**) sur les 13 tables contenant des données personnelles. Toute requête passe par `withUser(userId)`. Même une requête SQL qui oublierait `where user_id = …` ne verrait rien. Le rôle applicatif n'est ni propriétaire ni super-utilisateur. | tests/integration (isolation, privacy) |
| Injection SQL | Protégé | Drizzle et requêtes paramétrées uniquement ; aucune concaténation de SQL avec une donnée utilisateur. | revue + typecheck |
| XSS | Protégé | Aucun `dangerouslySetInnerHTML` ; React échappe tout. CSP stricte avec nonce par requête (`script-src 'self' 'nonce-…' 'strict-dynamic'`). La page de désabonnement a sa propre CSP. | e2e |
| CSRF | Protégé | Cookies `SameSite=Lax`, vérification de l'origine sur les routes d'envoi de fichiers, actions serveur Next.js limitées à l'hôte de `APP_URL` (`allowedOrigins`, ajouté en phase 7). | e2e |
| SSRF | Protégé | L'application ne télécharge jamais une adresse fournie par l'utilisateur (l'adresse d'une offre n'est qu'enregistrée). Le moteur PDF ne charge que l'adresse interne de l'application. | revue |
| Sessions et cookies | Protégé | Cookies `HttpOnly`, `Secure` en production, préfixe `smartcv`, durée limitée, double authentification disponible, limitation des tentatives par compte et par appareil. | tests/integration/auth |
| Secrets | Protégé | Variables d'environnement validées au démarrage (zod) ; refus de démarrer en production sans HTTPS ni secret solide ; `.env*` hors Git ; la clé IA n'apparaît dans aucun journal ni message d'erreur. | tests/unit/env, log |
| Fichiers importés | Protégé | Taille et type contrôlés, analyse en mémoire, aucun fichier exécuté ni stocké tel quel, limitation de débit, origine vérifiée. | tests/integration/import |
| Injection de prompt | Protégé (limites) | Les données utilisateur sont encadrées par `<donnees>` avec `<` échappé : impossible de fermer le cadre. Les sorties du modèle passent par des gardes : inventions, chiffres gonflés, **adresses et balises absentes du CV** (ajouté en phase 7) ; les sorties mal formées sont refusées. | tests/unit/security-ai.test.ts |
| Dépense IA abusive | Protégé | Verrou par compte (avis simultanés), réservation du coût avant l'appel, plafonds par compte (jour, mois) et global, cache des demandes identiques. 30 demandes différentes en parallèle d'un même compte : au plus 2 envoyées ; la même demande ×10 : 1 appel. | tests/integration/ai-claude.test.ts |
| Abus d'API | Renforcé | Limite de 120 actions par minute et par compte (nouveau), limites des routes d'import et d'export, au plus 2 exports PDF simultanés par compte (nouveau), `Cache-Control: no-store` sur `/api/*` (nouveau). | tests/unit, e2e |
| Journaux | Renforcé | Journalisation structurée JSON sans pile d'appels ; masquage des e-mails, clés, jetons, adresses de connexion, longues suites de chiffres (nouveau). Crochet d'erreurs de requêtes Next.js. | tests/unit/log.test.ts |
| En-têtes | Renforcé | Ajout de COOP, CORP, `X-Permitted-Cross-Domain-Policies`, Permissions-Policy étendue ; HSTS aussi derrière un serveur frontal (`X-Forwarded-Proto`). | e2e |
| E-mails | Renforcé | Transport SMTP : TLS obligatoire hors réseau local, délais d'attente, authentification ; rappels avec consentement explicite, désabonnement signé (HMAC), plafond de 10 e-mails par jour et par compte, idempotence en base. | tests/integration/reminders.test.ts |
| Données personnelles | Vérifié | Export complet (chaque table portant un `user_id` est couverte ou expliquée) et suppression en cascade vérifiée table par table ; le journal d'audit est anonymisé. | tests/integration/privacy.test.ts |

## 3. Vulnérabilités trouvées et corrigées pendant l'audit

1. **Une URL pouvait passer la garde anti-invention** de la correction IA quand ses mots étaient déjà dans le CV. Corrigé : `foreignMarkup` rejette toute adresse ou balise nouvelle.
2. **Aucune limite globale d'actions par compte** : un compte pouvait saturer le serveur par actions répétées. Corrigé : 120 par minute.
3. **Exports PDF non plafonnés par compte** : un compte pouvait occuper tout le navigateur du moteur PDF. Corrigé : 2 simultanés, le reste reçoit 503.
4. **Messages d'erreur potentiellement chargés de données** (adresses, jetons) dans les journaux. Corrigé : tout passe par `logError`, qui masque.
5. **Préférences de notification activées par défaut** (non conforme au RGPD, consentement explicite requis). Corrigé : désactivées par défaut, migration appliquée aux comptes existants, consentement enregistré.
6. **Anomalies d'accessibilité** (lien d'évitement absent, zone défilante non atteignable au clavier, barre de navigation basse masquant le focus, débordement horizontal à 320 px). Corrigées et testées (voir docs/ACCESSIBILITE.md).
7. **Boucle infinie introduite puis corrigée avant livraison** dans l'optimisation du rendu « verre » pour les éléments étroits (détectée par la mesure de performance).

## 4. Dépendances

`npm audit` : 0 vulnérabilité élevée ou critique, **4 modérées**, toutes issues de `drizzle-kit` → `@esbuild-kit` → `esbuild ≤ 0.24.2` (faille du serveur de développement d'esbuild). Elles ne concernent que l'outil de génération de migrations, utilisé en développement. L'image de production est construite avec `npm prune --omit=dev` et les migrations se font par `scripts/migrate-prod.mjs` (drizzle-orm), sans drizzle-kit ni esbuild. **Risque résiduel : nul en production, à suivre en développement** (mise à jour de drizzle-kit quand le correctif sera publié).

## 5. Risques résiduels et décisions pour vous

- **Dépendance à l'en-tête Host/X-Forwarded-Proto** : derrière le serveur frontal, celui-ci doit réécrire ces en-têtes (c'est le cas dans le Caddyfile fourni) et l'application ne doit pas être joignable directement depuis Internet.
- **Clé du plafond PDF** : le plafond de 2 exports repose sur l'empreinte du cookie de session ; un utilisateur multi-sessions pourrait en lancer davantage, dans la limite de 120 actions par minute.
- **Lettres de motivation** : le texte généré n'est pas filtré pour les adresses (seul le CV l'est, car c'est le document qui engage la candidature). L'utilisateur relit chaque lettre.
- **Limitation de débit dans la base** : suffisante pour un serveur unique ; derrière plusieurs instances elle reste correcte (état partagé) mais ajoute une écriture par requête limitée.
- **Docker non testé ici** : les fichiers fournis n'ont pas pu être exécutés (Docker absent de la machine). À valider sur un serveur de préproduction.
- **Pas de scan externe** (pentest, ZAP) : à envisager avant l'ouverture publique, avec votre accord.
