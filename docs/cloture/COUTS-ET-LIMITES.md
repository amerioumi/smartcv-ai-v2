# Coûts réels et limites du projet

## 1. Coûts réels

| Poste | Coût | Détail |
|---|---|---|
| Hébergement de l'application (Vercel Hobby) | **0 €** | Offre gratuite, usage personnel et non commercial, aucune carte |
| Base de données (Neon, offre gratuite) | **0 €** | Projet gratuit, sans carte |
| E-mails (Gmail, mot de passe d'application) | **0 €** | Compte existant de l'étudiant |
| Nom de domaine | **0 €** | Adresse `smartcv-ai-v2.vercel.app` fournie par Vercel |
| Dépôt de code (GitHub, privé) | **0 €** | |
| Outils de test (Playwright, Vitest, Edge) | **0 €** | Open source |
| **IA : essai comparatif et recette (local)** | **0,3371 $** | 50 appels (40 d'essai, 10 de recette), décembre 2026, plafond d'essai de 1 $ |
| **IA : production** | **0,0563 $** | 16 appels réels : 1 d’essai (0,000472 $), 5 du compte de l’étudiant, 10 de la validation v2.0.1 (0,0376 $). Détail : [VALIDATION-v2.0.1.md](VALIDATION-v2.0.1.md) |
| **Total réellement dépensé** | **≈ 0,39 $** | Aucun abonnement, aucun achat |

Les montants de l'IA sont les coûts **enregistrés par l'application** à chaque appel (table `ai_usage`) à partir des tokens facturés, aux tarifs publics d'Anthropic en décembre 2026 (Haiku 5.5 : 0,10 / 0,50 $ par million de tokens ; Sonnet 5.5 : 2 / 10 $). Ils n'incluent ni taxes ni change. Les crédits utilisés sont ceux déjà détenus par l'étudiant.

### Coût de l'IA par fonction (mesuré sur CV courts)

| Fonction | Modèle | Coût moyen |
|---|---|---|
| Corriger l'orthographe | Haiku 5.5 | 0,0003 $ |
| Améliorer les descriptions | Haiku 5.5 | 0,0007 $ |
| Adapter à une offre | Haiku 5.5 | 0,0009 $ |
| Proposer un résumé | Sonnet 5.5 | 0,0055 $ |
| Lettre de motivation | Sonnet 5.5 | 0,009 $ |
| Questions d'entretien | Sonnet 5.5 | 0,006 $ |
| Retour sur une réponse | Sonnet 5.5 | 0,009 $ |
| Candidature complète (adaptation, amélioration, résumé, lettre, entretien) | | ≈ 0,08 $ |

Avec de vrais CV et annonces, prévoir 1,5 à 2 fois plus. Le score ATS et l'analyse d'offre sont calculés par règles : **gratuits**.

### Budget de production

Plafond global fixé à **0,65 $** (variable `AI_TOTAL_CAP_USD`), avec, depuis le 16 décembre 2026, 100 appels, 0,50 $ par jour et 0,65 $ par mois et par compte (6 appels, 0,10 $ et 0,30 $ auparavant). Le plafond global reste le verrou principal : à environ 0,004 $ l'appel en moyenne, 100 appels représentent près de 0,40 $, soit les deux tiers du budget total. Reste disponible après l'essai : 0,649528 $, soit environ huit candidatures complètes sur CV courts. L'application refuse d'appeler l'IA au-delà ; une limite mensuelle de dépense côté console Anthropic (5 $) et l'absence de recharge automatique sont le second verrou (à vérifier par l'étudiant dans la console).

## 2. Limites du projet

### Hébergement gratuit

- **Démarrage à froid** : après une période sans trafic, la base (Neon) se réveille en ≈ 0,3 s et le premier PDF prend ≈ 7 s (Chromium allégé téléchargé puis mis en cache).
- **Quotas gratuits** de Vercel Hobby et de Neon (calcul, stockage, appels) : suffisants pour une démonstration, pas pour un trafic réel. Les chiffres exacts changent ; voir [DEPLOIEMENT-GRATUIT.md](../DEPLOIEMENT-GRATUIT.md) (certains y sont marqués « à confirmer »).
- **Usage non commercial** exigé par Vercel Hobby : adapté à un projet académique, **pas** à une exploitation commerciale.
- **Rappels quotidiens** (une exécution par jour) au lieu d'une exécution à l'heure près.
- **E-mails** : limite d'envoi quotidienne de Gmail (de l'ordre de quelques centaines), adresse d'expéditeur personnelle, pas de domaine dédié (risque de classement en indésirables).
- **Pas de sauvegarde automatique en production** : les scripts `backup` et `restore:test` existent (testés en local), mais aucune sauvegarde planifiée n'est configurée sur Neon.

### Fonctionnel

- **OCR** : 3 pages et 90 s au plus, français seulement, photo non extraite d'un scan, PDF de plus de 15 pages refusés.
- **Score ATS** : mots-clés limités à un lexique ; c'est un indicateur, pas un verdict d'un vrai logiciel de recrutement.
- **IA** : qualité mesurée sur peu de cas (essai de 30 appels) ; le contrôle contre l'exagération repose sur des familles de mots et peut laisser passer une exagération dite autrement. **La relecture humaine reste nécessaire.** Le traitement par Anthropic peut avoir lieu hors de l'Union européenne ; un accord de traitement des données n'a pas été signé (projet académique).
- **Lettres de motivation** : non filtrées pour les adresses (le CV l'est).
- **Langues** : interface et assistant en français.
- **Pas de paiement ni d'abonnement** (volontaire) ; la page Tarifs est informative.

### Sécurité et qualité

- **Pas de test d'intrusion externe.**
- **Docker et `deploy/`** : fichiers fournis mais jamais exécutés.
- **Pas de test sur appareil mobile physique** ni de test manuel avec lecteur d'écran : voir [RECETTE-MANUELLE.md](RECETTE-MANUELLE.md).
- **4 vulnérabilités modérées** d'un outil de développement (`drizzle-kit`), hors du code de production.
- **Charge** mesurée en local (40 utilisateurs simultanés) ; pas de test de charge sur l'instance en ligne, volontairement, pour ne pas épuiser les quotas gratuits.

## 3. Pistes d'évolution

1. Sauvegardes planifiées et restauration testée sur Neon.
2. Domaine dédié et expéditeur d'e-mails professionnel.
3. Test d'intrusion et audit avec lecteur d'écran.
4. Mesure de qualité de l'IA sur un jeu de CV réels annotés.
5. Préchauffage du moteur PDF, version 1 920 px du décor pour mobile.
6. Facultatif, hors projet académique : abonnement et facturation.
