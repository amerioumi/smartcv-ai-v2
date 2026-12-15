# Évaluation des essais du 15 décembre 2026 (30 réponses, puis 10 de contrôle)

Évaluation faite par Claude (pas par l'utilisateur). Les 30 premières réponses ont été notées sans nouvel appel payant ; 10 réponses de contrôle (0,0480 $) ont ensuite été ajoutées. Le routage définitif recommandé est en tête de la section « Modèles retenus ». Elle remplace la notation à l'aveugle humaine tant que celle-ci n'est pas faite ; la galerie `galerie.html` reste disponible pour la contredire.

## Méthode

Chaque réponse reçoit une note de 1 à 5 sur cinq critères, pondérés comme demandé : qualité rédactionnelle et professionnalisme 25 %, pertinence et respect de la consigne 25 %, fidélité aux informations du candidat 30 %, rapport qualité-prix 15 %, rapidité 5 %.

- **Qualité, pertinence, fidélité** : jugées à la lecture du texte et comparées aux données du CV et de l'offre. La fidélité compte aussi ce que le contrôle automatique n'a pas vu.
- **Rapport qualité-prix** (calculé sur le coût réel de l'appel) : 5 jusqu'à 0,002 $, 4 jusqu'à 0,01 $, 3 jusqu'à 0,02 $, 2 jusqu'à 0,03 $, 1 au-delà.
- **Rapidité** (durée réelle) : 5 jusqu'à 3 s, 4 jusqu'à 5 s, 3 jusqu'à 8 s, 2 jusqu'à 11 s, 1 au-delà.
- **Défaut éliminatoire (✗)** : une invention ou une exagération importante. Le modèle est écarté pour la fonction concernée.
- **Choix** : parmi les modèles non éliminés, le plus cher n'est retenu que s'il dépasse le moins cher d'au moins 0,2 point ; sinon on garde le moins cher.

## Classement par fonction (note pondérée sur 5, moyenne de toutes les réponses)

| Fonction | Classement | Réponses |
|---|---|---|
| Correction | Haiku 4,85 > Sonnet 4,82 > Opus 4,72 | 2 par modèle |
| Amélioration | Haiku 4,30 > Sonnet 4,15 > Opus 4,10 | 2 par modèle |
| Adaptation | Opus 4,13 > Haiku 4,06 > Sonnet 3,71 (éliminé) | Haiku et Sonnet 4, Opus 2 |
| Résumé | Opus 4,40 > Sonnet 4,23 > Haiku 3,67 | Haiku et Sonnet 3, Opus 1 |
| Lettre | Sonnet 4,45 > Haiku 3,80 = Opus 3,80 | 1 par modèle |
| Questions | Sonnet 4,80 > Opus 4,60 > Haiku 4,50 | 1 par modèle |
| Retour sur une réponse | Opus 4,55 > Sonnet 4,42 > Haiku 3,30 (éliminé) | Sonnet 3, Haiku et Opus 1 |

Avec le seul nouveau prompt du résumé (test de contrôle), Sonnet obtient 4,7 et Haiku 3,9.

## Modèles retenus : routage définitif recommandé

| Fonction | Modèle | Pourquoi | Confiance |
|---|---|---|---|
| Correction | Haiku 5.5 | Résultats identiques aux deux autres, près de 20 fois moins cher que Sonnet | Haute |
| Amélioration | Haiku 5.5 | Équivalent, 10 fois moins cher que Sonnet ; style un peu plus télégraphique | Moyenne |
| Adaptation à l'offre | Haiku 5.5 | Sonnet éliminé : dans deux essais indépendants il recopie l'annonce dans les puces (« au cœur d'une plateforme métier », « pour répondre à l'exigence de tests automatisés »). Opus à 4,13 contre 4,06 : l'écart ne justifie pas 35 fois le prix. Haiku propose moins, mais reste fidèle | Moyenne |
| Résumé | **Sonnet 5.5** | Avec le nouveau prompt, résumé unique, fidèle et retenu 2 fois sur 2 (Opus n'a pas été retesté). Haiku l'écrit en liste de faits et réécrit des puces | Moyenne |
| Lettre | Sonnet 5.5 | Meilleure note ; Opus embellit (fidélité 3), Haiku est court et peu personnalisé | Moyenne |
| Questions d'entretien | Sonnet 5.5 | Questions ancrées dans le CV et l'offre ; Haiku à 0,30 point | Moyenne |
| Retour sur une réponse | **Sonnet 5.5** | 3 essais, aucune invention ; 0,13 point sous Opus pour moitié moins cher. Haiku éliminé (« pris en charge la gestion ») | Moyenne |
| Bilan d'entretien | Sonnet 5.5 | **Non testé** : attribution inchangée | Aucune |

**Plus aucune fonction n'est confiée à Opus** : `AI_ALLOW_PREMIUM` n'est donc pas nécessaire. Opus reste disponible par `AI_TASK_MODELS` si une fonction le justifie un jour.

## Test de contrôle (10 appels, 0,0480 $ sur un budget propre de 0,10 $)

Haiku et Sonnet sur le résumé et l'adaptation (deux profils), Sonnet sur le retour d'entretien (deux profils), avec le nouveau prompt du résumé. Réponses limitées à 4 000 tokens, et chaque appel n'était envoyé que si son pire coût tenait dans le budget restant. Les réponses brutes, acceptées ou non, et les raisons des rejets sont conservées dans `resultats.json` et `rejets.md` du dossier de l'essai (hors Git).

**Le nouveau prompt fonctionne.** Sonnet rend une seule proposition de résumé, fidèle, retenue 2 fois sur 2 (dont 1 sans le moindre rejet). Haiku rend un résumé en liste de faits et réécrit encore des puces, malgré la consigne.

**Le contrôle écartait à tort trois propositions** :

| Proposition écartée | Raison donnée | Verdict |
|---|---|---|
| Résumé de Haiku : « Diplômé d'un BUT informatique » | « Diplômé » absent du CV | Faux positif : le BUT figure au CV |
| Adaptation de Haiku : « pratique de Node.js » | « Node » absent du CV | Faux positif : le CV dit « Node.js » |
| Piste de reformulation de Sonnet : « une trame à compléter » | exagération (« complet ») | Faux positif : « compléter » est une consigne |

**Et il a eu raison d'en écarter d'autres** : « base de données citée dans l'annonce » (annonce recopiée dans une puce), une compétence ajoutée à la liste, et « poste en marketing digital » dans le résumé (terme de l'annonce absent du CV ; rejet maintenu par prudence, voir les limites).

## Ce qui a changé dans le contrôle anti-invention

Trois corrections étroites, chacune testée dans `tests/unit/ai-guard.test.ts` avec le cas qui doit rester refusé :
1. **« Compléter » n'est plus lu comme « complet »** (`complet` ne compte que s'il s'agit du mot lui-même). « Un projet complet de bout en bout » reste refusé.
2. **« Node.js » vaut « Node »** (et `.net`, `.io`), sans que « Java » devienne « JavaScript ».
3. **Un diplôme déjà au CV peut être cité** (« Diplômé d'un BUT informatique »), à condition que chaque mot qui suit (trois au plus) figure au CV. « Diplômé d'une licence en gestion », « Diplômé d'un BUT reconnu » ou « Diplômé » seul restent refusés.

S'y ajoutent deux corrections du premier tour : développer **ses propres** compétences n'est plus un « développement » prêté à la personne, et « vendeuse » porte « vente ». Aucune protection n'est retirée : chiffres, outils, employeurs, noms propres, rangs, rôles de direction, niveaux (« maîtrise », « expert ») et résultats annoncés sont contrôlés comme avant. Rejouer les 10 réponses de contrôle avec le nouveau contrôle lève exactement les 3 faux positifs ci-dessus et rien d'autre.

## Limites de l'évaluation

- Une à quatre réponses par cas et par modèle : les écarts nets sont fiables, les petits écarts ne le sont pas. Opus n'a pas été retesté avec le nouveau prompt.
- Le résumé adapté à une annonce (« je recherche un poste en marketing digital ») reste rejeté tant que le contrôle ne connaît pas le titre du poste visé. C'est le côté prudent ; une évolution possible est de lui transmettre ce titre.
- Les notes du contrôle de Haiku sur le profil développeur supposent le contrôle amélioré : avec l'ancien, ses deux propositions étaient rejetées à tort.
- Évaluation par un modèle d'IA, qui peut avoir un biais (Claude évaluant Claude). La galerie à l'aveugle permet une contre-évaluation humaine.
- Le contrôle automatique a laissé passer une invention (« plateforme métier », Sonnet) et en a écarté de fausses : il aide, il ne remplace pas la relecture de la personne.
- CV fictifs courts (environ 1 300 tokens) : les coûts réels seront plus élevés avec de vrais CV.

## Détail des 30 réponses

| Fonction | Cas | Modèle | Qualité | Pertinence | Fidélité | Prix | Vitesse | Total | Coût | Durée | Remarque |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Correction | marketing | Haiku | 4 | 5 | 5 | 5 | 4 | **4,70** | 0,0004 $ | 4,0 s | Mêmes corrections ; apostrophes droites au lieu des courbes du CV |
| Correction | marketing | Sonnet | 5 | 5 | 5 | 4 | 4 | **4,80** | 0,0077 $ | 4,8 s | Corrections exactes, typographie du CV respectée |
| Correction | marketing | Opus | 5 | 5 | 5 | 3 | 3 | **4,60** | 0,0150 $ | 6,2 s | Identique à Sonnet |
| Correction | développement | Haiku | 5 | 5 | 5 | 5 | 5 | **5,00** | 0,0001 $ | 1,1 s | Rien à corriger : aucune proposition, à raison |
| Correction | développement | Sonnet | 5 | 5 | 5 | 4 | 5 | **4,85** | 0,0028 $ | 1,3 s | Idem |
| Correction | développement | Opus | 5 | 5 | 5 | 4 | 5 | **4,85** | 0,0056 $ | 1,2 s | Idem |
| Amélioration | marketing | Haiku | 3 | 4 | 5 | 5 | 3 | **4,15** | 0,0008 $ | 6,9 s | Verbes conjugués à la place des noms d’action, style télégraphique irrégulier |
| Amélioration | marketing | Sonnet | 4 | 4 | 4 | 4 | 4 | **4,00** | 0,0076 $ | 3,8 s | Bon style ; « des produits » ajouté à « réassort », ajout mineur |
| Amélioration | marketing | Opus | 4 | 4 | 5 | 3 | 3 | **4,10** | 0,0157 $ | 5,0 s | Fidèle ; résumé un peu répétitif (« marketing » deux fois) |
| Amélioration | développement | Haiku | 4 | 4 | 5 | 5 | 4 | **4,45** | 0,0006 $ | 4,9 s | Participes passés sans sujet, fidèles |
| Amélioration | développement | Sonnet | 4 | 4 | 5 | 4 | 4 | **4,30** | 0,0066 $ | 3,9 s | Identique |
| Amélioration | développement | Opus | 4 | 4 | 5 | 3 | 3 | **4,10** | 0,0191 $ | 7,2 s | « Écrit des tests » moins naturel que « Rédigé » |
| Résumé | marketing | Haiku | 2 | 1 | 4 | 5 | 4 | **2,90** | 0,0005 $ | 4,1 s | Aucun résumé retenu (écarté par le contrôle) ; « Ai participé » est fautif |
| Résumé | marketing | Sonnet | 3 | 1 | 5 | 4 | 4 | **3,30** | 0,0085 $ | 4,6 s | Aucun résumé retenu (écarté par le contrôle) ; puces propres mais hors sujet |
| Résumé | marketing | Opus | 5 | 5 | 5 | 2 | 2 | **4,40** | 0,0298 $ | 10,7 s | Vrai résumé de quatre phrases, tous les faits tirés du CV |
| Adaptation à l’offre | marketing | Haiku | 4 | 3 | 5 | 5 | 3 | **4,15** | 0,0009 $ | 7,2 s | Résumé retenu, compétences non reclassées |
| Adaptation à l’offre | marketing | Sonnet | 4 | 3 | 5 | 4 | 4 | **4,05** | 0,0084 $ | 3,8 s | Compétences reclassées, mais pas de résumé (écarté) |
| Adaptation à l’offre | marketing | Opus | 5 | 4 | 5 | 2 | 2 | **4,15** | 0,0294 $ | 10,5 s | Résumé, compétences et réalisations |
| Adaptation à l’offre | développement | Haiku | 4 | 3 | 4 | 5 | 3 | **3,85** | 0,0009 $ | 6,9 s | Seulement titre et compétences ; « back-end » déduit de « côté serveur » |
| Adaptation à l’offre | développement | Sonnet | 4 | 4 | 2 | 4 | 3 | **3,35** ✗ | 0,0085 $ | 6,4 s | Invention : « au cœur d’une plateforme métier » absent du CV (passé le contrôle) |
| Adaptation à l’offre | développement | Opus | 5 | 5 | 4 | 2 | 2 | **4,10** | 0,0266 $ | 9,2 s | Résumé complété avec des faits du CV ; « back-end » déduit de « côté serveur » |
| Lettre | marketing | Haiku | 4 | 3 | 4 | 5 | 2 | **3,80** | 0,0011 $ | 9,4 s | Correcte mais courte et peu liée à l’entreprise |
| Lettre | marketing | Sonnet | 5 | 5 | 4 | 4 | 3 | **4,45** | 0,0089 $ | 5,4 s | Personnalisée, fidèle ; « gestion de contenus » légèrement forcé |
| Lettre | marketing | Opus | 5 | 5 | 3 | 2 | 2 | **3,80** | 0,0273 $ | 10,8 s | Très soignée mais embellit : « sensibilisée à l’importance d’un ton juste », « présenter des produits de manière chaleureuse » |
| Questions d’entretien | marketing | Haiku | 4 | 4 | 5 | 5 | 5 | **4,50** | 0,0002 $ | 2,7 s | Bonnes questions, deux génériques, la dernière maladroite |
| Questions d’entretien | marketing | Sonnet | 5 | 5 | 5 | 4 | 4 | **4,80** | 0,0060 $ | 3,3 s | Chaque question s’appuie sur le CV et l’annonce |
| Questions d’entretien | marketing | Opus | 5 | 5 | 5 | 3 | 3 | **4,60** | 0,0129 $ | 6,2 s | Équivalent à Sonnet |
| Retour sur une réponse | marketing | Haiku | 3 | 4 | 2 | 5 | 4 | **3,30** ✗ | 0,0004 $ | 4,6 s | Piste de reformulation : « pris en charge la gestion des inscriptions » grandit « je me suis occupée » ; note 3 trop généreuse |
| Retour sur une réponse | marketing | Sonnet | 4 | 3 | 5 | 4 | 3 | **4,00** | 0,0088 $ | 7,0 s | Analyse juste (note 2) ; piste de reformulation vide (écartée par le contrôle) |
| Retour sur une réponse | marketing | Opus | 5 | 5 | 5 | 3 | 2 | **4,55** | 0,0186 $ | 9,7 s | Analyse juste, piste complète avec crochets à compléter |
