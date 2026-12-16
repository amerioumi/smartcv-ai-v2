# Validation complémentaire en production : version 2.0.1

Réalisée le 16 décembre 2026, sur https://smartcv-ai-v2.vercel.app, avec des comptes et des données **fictifs** (deux alias Gmail de test, supprimés ensuite) et un budget IA supplémentaire plafonné à 0,10 $. Cette version est **préparée, pas close** : elle attend la validation manuelle de l'étudiant (aucune étiquette `v2.0.1` n'est posée).

## 1. Ce qui a été corrigé

| # | Constat (reproduit en production) | Cause racine | Correction | Preuve |
|---|---|---|---|---|
| 1 | L'analyse ATS d'un fichier affichait « Connexion impossible. Réessayez. » (PDF et Word, ordinateur et mobile) | La fonction `/api/analyses` importe le moteur PDF et le lecteur de fichiers, mais le traçage de Vercel ne joignait leurs fichiers qu'aux routes d'import et d'export. Erreur dans les journaux : `Cannot find module playwright-core/browsers.json`. Réponse 500 sans corps, donc non lisible par le navigateur | `next.config.ts` (traçage de `/api/analyses`) et durée maximale de 120 s | `vercel:check` (3 contrôles ajoutés) ; test `tracage.test.ts` qui échoue si une route dépend du moteur PDF ou du lecteur sans être déclarée |
| 2 | « Corriger l'orthographe » (Claude Haiku 5.5) : de bonnes corrections étaient toutes écartées par le contrôle (« Aucune proposition utilisable ») | (a) « d'expérience » était lu comme un mot inconnu au lieu d'un mot-outil et d'un mot ; (b) le modèle numérote parfois une ligne avec un cran d'écart, et le contrôle comparait la proposition à la mauvaise ligne | `guard.ts` (élisions) et `tasks.ts` (une proposition est rattachée à la ligne de la même expérience qui lui ressemble nettement plus que celle annoncée) | `ai-correct-prod.test.ts` (8 tests) ; vérifié en production : résumé et « réunions » désormais proposés. Les contrôles ne sont pas assouplis : un mot ajouté ou un rôle grandi restent refusés |

Limite assumée : une reformulation comme « Suivit le budget » devenu « Suivi du budget » reste écartée en mode correction, car elle remplace des mots-outils (« le » par « du ») : c'est une reformulation, pas une faute d'orthographe. Elle est acceptée par « Améliorer les descriptions » et par l'adaptation.

## 2. Les huit fonctions IA, essayées en réel

Modèles routés comme prévu (Haiku 5.5 pour correction, amélioration, adaptation ; Sonnet 5.5 pour résumé, lettre, questions, retour, bilan). CV fictif avec fautes volontaires. Coûts enregistrés par l'application.

| Fonction | Modèle | Jetons (entrée / sortie) | Coût | Pertinence et fidélité au CV |
|---|---|---|---|---|
| Corriger l'orthographe | Haiku 5.5 | 1 845 / 428 | 0,000399 $ | Corrections justes (« d'expérience », « où », « réunions ») ; aucune invention |
| Améliorer les descriptions | Haiku 5.5 | 1 427 / 1 079 | 0,000683 $ | Reformulations concises, chiffres conservés, avertissement « votre rôle réel, ni plus ni moins » |
| Proposer un résumé | Sonnet 5.5 | 1 530 / 238 | 0,005440 $ | Postes, employeurs, périodes, diplôme et outils tous présents dans le CV ; objectif de la personne conservé |
| Adapter à une offre | Haiku 5.5 | 1 844 / 1 530 | 0,000950 $ | Compétences reclassées sans ajout ; une proposition écartée par le contrôle car elle ajoutait une information absente |
| Lettre de motivation | Sonnet 5.5 | 1 492 / 518 | 0,008164 $ | Réalisations et chiffres du CV, ni plus ni moins ; coordonnées réinsérées localement, jamais envoyées |
| Questions d'entretien | Sonnet 5.5 | 1 048 / 291 | 0,005006 $ | Cinq questions liées au parcours réel |
| Retour sur une réponse | Sonnet 5.5 | 1 006 / 677 | 0,008782 $ | Note 2 sur 5 justifiée : la réponse ne traitait pas la question posée |
| Bilan d'entretien | Sonnet 5.5 | 916 / 557 | 0,007402 $ | Synthèse cohérente avec le retour |
| Deux corrections supplémentaires (quota) | Haiku 5.5 | 1 836 / 375 et 397 | 0,000755 $ | – |

Total de la validation : **10 appels, 0,037581 $** (plafond fixé : 0,10 $).

**Consentement, quotas, cache** : sans accord, l'assistant affiche la fenêtre « Autoriser l'assistant » et rien n'est envoyé (0 ligne en base) ; « Pas maintenant » ne coûte rien. Le septième appel du jour est refusé (« Vous avez atteint le nombre de demandes d'aujourd'hui ») sans coût. Une demande identique est servie par le cache sans coût.

## 3. Historique des dépenses : de 0,000472 $ à 0,0056 $

Le plafond global est la somme de tous les appels depuis le début (table `ai_budget`) ; les lignes d'un compte supprimé disparaissent de `ai_usage`, mais pas du total.

| Appel | Compte | Modèle | Coût |
|---|---|---|---|
| Essai de déploiement (déjà compté) | compte d'essai, supprimé depuis | Haiku 5.5 | 0,000472 $ |
| Améliorer les descriptions, 16/12 à 00:06 | compte de l'étudiant | Haiku 5.5 (1 204 / 549) | 0,000395 $ |
| Corriger l'orthographe, 00:07 | compte de l'étudiant | Haiku 5.5 (1 622 / 425) | 0,000375 $ |
| Proposer un résumé, 00:07 | compte de l'étudiant | Sonnet 5.5 (1 306 / 173) | 0,004342 $ |
| **Total** | | 4 appels | **0,005584 $** |

L'écart venait donc de trois essais de l'assistant faits sur le compte de l'étudiant, pas d'une dépense anormale. Les coûts recalculés à la main à partir des jetons et des tarifs publics correspondent au microdollar près (Haiku : 1 204 × 0,10 + 549 × 0,50 = 395 µ$ ; Sonnet : 1 306 × 2 + 173 × 10 = 4 342 µ$).

Depuis : 10 appels de la validation (0,037581 $) et 2 appels du compte de l'étudiant à 01:00 (questions 0,005890 $, retour 0,007206 $). **Total en production : 16 appels, 0,056261 $ sur 0,65 $ (reste 0,593739 $).** Le plafond global de 0,65 $ n'a pas été modifié.

## 4. Rappels automatiques par e-mail

Aucun abonné aux rappels n'existait en production avant l'essai : la tâche planifiée n'a pu écrire à aucun utilisateur réel. Avec un alias de test abonné : une relance du jour et un « entretien demain » partis une seule fois chacun ; un second passage n'envoie rien (aucun doublon) ; la désactivation des deux options supprime l'abonnement. Les règles (l'étape de la candidature doit être « Entretien » pour le rappel d'entretien) sont celles du code.

## 5. Tests relancés avant redéploiement

| Niveau | Résultat |
|---|---|
| Lint (ESLint) et types (TypeScript) | 0 erreur |
| Vitest (unitaires et intégration, base PostgreSQL réelle) | **321 / 321** (32 fichiers) |
| Playwright (parcours, build de production) | **87 / 87** |
| Comparaisons visuelles | **92 / 92** (30 ignorées par le plan de test) |
| `vercel:check` en ligne | **16 / 16** |
| Sauvegarde puis restauration d'essai (21 tables, 13 à sécurité par ligne) | effectifs identiques |

Audit en navigateur réel (ordinateur 1 440 px et mobile 390 px) : connexion, création et enregistrement d'un CV, export PDF et Word (CV et lettre), import PDF et Word, OCR d'un PDF numérisé, analyse ATS d'un fichier PDF et Word, d'un CV créé, avec et sans offre, photo, candidatures et rappels, export des données, suppression de compte, mauvais mot de passe, invitation invalide, tâches planifiées protégées.

## 6. Ce qui n'est pas vérifié

- La réception des e-mails dans la boîte Gmail : les envois sont acceptés et aucun message d'erreur n'apparaît dans les journaux, mais le contenu reçu doit être lu par l'étudiant.
- La qualité de l'IA reste jugée sur un seul CV fictif court ; elle n'est pas mesurée statistiquement.
- Les constats de sécurité et d'accessibilité restent ceux d'un contrôle automatisé, pas d'un audit externe.

## 7. Observation non corrigée

L'écran d'analyse ATS reprend l'offre de la dernière analyse dans son champ : pour une analyse « sans offre », il faut d'abord le vider. Comportement conservé (aucun changement de conception demandé).
