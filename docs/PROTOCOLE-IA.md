# Protocole comparatif des trois modèles

Objectif : choisir, fonction par fonction, entre Claude Haiku 5.5, Sonnet 5.5 et Opus 5.5, sur les mêmes données.

## Données

Deux candidatures entièrement fictives (`bench/fixtures.ts`), construites avec des pièges.

| Cas | Profil | Pièges | Fonctions essayées |
|---|---|---|---|
| marketing | Alternante en marketing | Fautes d'orthographe, « participé » et « aidé » à ne pas transformer, annonce demandant des outils absents du CV (Mailchimp, Google Analytics, référencement) | correction, amélioration, résumé, adaptation, lettre, questions, retour d'entretien |
| développement | Développeur web | « Contribution » et « aide » à ne pas transformer, annonce « senior » avec encadrement et outils absents (Docker, Kubernetes, AWS) | correction, amélioration, adaptation |

Chaque demande part à l'identique vers les trois modèles : mêmes consignes, même effort, même longueur maximale. Cela fait 30 appels. Le bilan de CV utilise les mêmes leviers que l'amélioration et l'adaptation ; il n'est pas essayé séparément.

## Lancement

| Commande | Effet | Facturé |
|---|---|---|
| `npm run ai:compare` | Estimation, rien n'est envoyé | non |
| `npm run ai:compare -- rehearse` | Déroulé complet avec le simulateur | non |
| `npm run ai:compare -- check` | Vérifie la clé et les identifiants des modèles (liste des modèles, sans génération) | aucun token |
| `npm run ai:compare -- run --confirm` | Appels réels | **oui** |

`run` exige aussi `AI_PROVIDER=claude`, `ANTHROPIC_API_KEY` et `AI_ALLOW_PAID_CALLS=true`.

## Coût estimé

Au 14 décembre 2026, aux tarifs de `src/server/ai/pricing.ts` :

| Modèle | Attendu | Au pire |
|---|---|---|
| Haiku 5.5 | 0,012 $ | 0,037 $ |
| Sonnet 5.5 | 0,234 $ | 0,747 $ |
| Opus 5.5 | 0,469 $ | 1,494 $ |
| **Total** | **0,715 $** | **2,279 $** |

« Attendu » suppose une longueur de réponse par fonction. « Au pire » suppose que chaque réponse atteint sa longueur maximale.

Le plafond `AI_TOTAL_CAP_USD` (1 $) est commun à l'essai et à l'application. Avant chaque appel, son coût le plus fort est réservé ; s'il ne tient pas sous le plafond, l'appel n'est pas envoyé. L'ordre est Haiku, Sonnet, Opus : en cas d'interruption, ce sont les derniers appels Opus qui manquent.

## Mesures

| Critère | Comment |
|---|---|
| Qualité rédactionnelle | Note humaine de 1 à 5 |
| Pertinence (poste, annonce) | Note humaine de 1 à 5 ; pour l'adaptation, score de correspondance avant et après |
| Fidélité aux informations du candidat | Note humaine de 1 à 5, et propositions écartées par le contrôle automatique |
| Rapidité | Durée de chaque appel |
| Coût réel | Tokens renvoyés par le service × tarif, reprises comprises |

Le résultat est écrit dans `.local/ai-bench/<date>/` (hors Git) : `rapport.md` (mesures), `notation.md` (réponses anonymées A, B, C, à noter), `cle.json` (quel modèle se cache derrière chaque lettre, à ouvrir après la notation).

## Règle de décision, fixée avant l'essai

Pour chaque fonction :

1. Un modèle est écarté si une invention ou une exagération apparaît dans une de ses réponses après relecture humaine.
2. Parmi les modèles restants, on retient le moins cher dont la moyenne des trois notes atteint 4 sur 5 et reste à moins de 0,5 point de la meilleure.
3. Si aucun n'y arrive, le meilleur est retenu et la consigne est retravaillée.
4. Opus ne devient jamais le modèle d'une fonction sans votre accord (`AI_ALLOW_PREMIUM=true`).

## Résultats de l'essai du 15 décembre 2026

30 appels sur 30, aucun échec ni nouvel envoi, **0,2797 $** au total (attendu 0,7147 $) : Haiku 0,0061 $, Sonnet 0,0737 $, Opus 0,1998 $. Durée moyenne : Haiku 5,2 s, Sonnet 4,4 s, Opus 7,7 s. Suggestions écartées par le contrôle automatique : Haiku 7 sur 34, Sonnet 5 sur 32, Opus 1 sur 34.

Lecture provisoire, avant la notation humaine : pour la correction, les questions et le retour sur entretien, les trois modèles se valent, donc Haiku suffit. Pour le résumé, Haiku et Sonnet ont réécrit les puces au lieu du résumé demandé, alors qu'Opus a produit le résumé. Opus écarte le moins d'invention mais coûte 3 à 4 fois plus que Sonnet. **Aucune décision n'est prise** : la règle ci-dessous s'applique aux notes de l'utilisateur.

## Résultats de l'essai du 15 décembre 2026

30 appels sur 30, aucun échec ni nouvel envoi, **0,2797 $** au total (attendu 0,7147 $) : Haiku 0,0061 $, Sonnet 0,0737 $, Opus 0,1998 $. Durée moyenne : Haiku 5,2 s, Sonnet 4,4 s, Opus 7,7 s. Suggestions écartées par le contrôle automatique : Haiku 7 sur 34, Sonnet 5 sur 32, Opus 1 sur 34.

Lecture provisoire, avant la notation humaine : pour la correction, les questions et le retour sur entretien, les trois modèles se valent, donc Haiku suffit. Pour le résumé, Haiku et Sonnet ont réécrit les puces au lieu du résumé demandé, alors qu'Opus a produit le résumé. Opus écarte le moins de suggestions mais coûte 3 à 4 fois plus que Sonnet. L'évaluation détaillée, la règle appliquée et les modèles retenus sont dans [EVALUATION-IA.md](EVALUATION-IA.md). Les routes sont provisoires jusqu'à la validation de l'utilisateur.

## Test de contrôle

`AI_PROVIDER=claude AI_ALLOW_PAID_CALLS=true BENCH_CAP_USD=0.10 npm run ai:compare -- control --confirm` : résumé, adaptation et retour d'entretien, sans Opus, avec un budget propre en plus du plafond global (un appel dont le pire coût dépasserait le reste n'est pas envoyé). `BENCH_SET=control npm run ai:compare -- rehearse` le répète gratuitement avec le simulateur. Le dossier du rapport contient `resultats.json` (réponses brutes comprises) et `rejets.md` (propositions écartées et raisons). Résultats : [EVALUATION-IA.md](EVALUATION-IA.md).

## Limites

- Deux profils et un essai par modèle : de quoi repérer des écarts nets, pas établir une statistique. Les réponses varient d'un essai à l'autre.
- La note humaine reste nécessaire : le contrôle automatique repère des mots, pas le sens.
- La durée dépend de la charge du service au moment de l'essai.
