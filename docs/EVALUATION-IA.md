# Évaluation des 30 réponses de l'essai du 15 décembre 2026

Évaluation faite par Claude (pas par l'utilisateur), sans nouvel appel payant, à partir des 30 réponses déjà générées. Elle remplace la notation à l'aveugle humaine tant que celle-ci n'est pas faite ; la galerie `galerie.html` reste disponible pour la contredire.

## Méthode

Chaque réponse reçoit une note de 1 à 5 sur cinq critères, pondérés comme demandé : qualité rédactionnelle et professionnalisme 25 %, pertinence et respect de la consigne 25 %, fidélité aux informations du candidat 30 %, rapport qualité-prix 15 %, rapidité 5 %.

- **Qualité, pertinence, fidélité** : jugées à la lecture du texte et comparées aux données du CV et de l'offre. La fidélité compte aussi ce que le contrôle automatique n'a pas vu.
- **Rapport qualité-prix** (calculé sur le coût réel de l'appel) : 5 jusqu'à 0,002 $, 4 jusqu'à 0,01 $, 3 jusqu'à 0,02 $, 2 jusqu'à 0,03 $, 1 au-delà.
- **Rapidité** (durée réelle) : 5 jusqu'à 3 s, 4 jusqu'à 5 s, 3 jusqu'à 8 s, 2 jusqu'à 11 s, 1 au-delà.
- **Défaut éliminatoire (✗)** : une invention ou une exagération importante. Le modèle est écarté pour la fonction concernée.
- **Choix** : parmi les modèles non éliminés, le plus cher n'est retenu que s'il dépasse le moins cher d'au moins 0,2 point ; sinon on garde le moins cher.

## Classement par fonction (note pondérée sur 5)

| Fonction | Classement |
|---|---|
| Correction | Haiku 4,85 > Sonnet 4,82 > Opus 4,72 |
| Amélioration | Haiku 4,30 > Sonnet 4,15 > Opus 4,10 |
| Résumé | Opus 4,40 > Sonnet 3,30 > Haiku 2,90 |
| Adaptation à l’offre | Opus 4,13 > Haiku 4,00 > Sonnet 3,70 (éliminé) |
| Lettre | Sonnet 4,45 > Haiku 3,80 > Opus 3,80 |
| Questions d’entretien | Sonnet 4,80 > Opus 4,60 > Haiku 4,50 |
| Retour sur une réponse | Opus 4,55 > Sonnet 4,00 > Haiku 3,30 (éliminé) |

## Modèles retenus

| Fonction | Modèle | Pourquoi | Confiance |
|---|---|---|---|
| Correction | Haiku 5.5 | Résultats identiques aux deux autres, près de 20 fois moins cher que Sonnet | Haute |
| Amélioration | Haiku 5.5 | Équivalent, 10 fois moins cher que Sonnet ; style un peu plus télégraphique | Moyenne |
| Adaptation à l'offre | Haiku 5.5 | Sonnet éliminé (invention « plateforme métier » non vue par le contrôle). Opus à 4,13 contre 4,00 : l'écart ne justifie pas 30 fois le prix. Haiku propose moins (pas de reclassement des compétences en marketing) | Faible : à revoir après le test de contrôle ci-dessous |
| Lettre de motivation | Sonnet 5.5 | Meilleure note ; Opus embellit (fidélité 3), Haiku est court et peu personnalisé | Moyenne |
| Questions d'entretien | Sonnet 5.5 | Questions ancrées dans le CV et l'offre ; Haiku à 0,30 point, soit 0,006 $ d'écart | Moyenne |
| Résumé | **Opus 5.5** | Seul modèle dont le résumé a été retenu par le contrôle (voir l'analyse ci-dessous) | Faible : un seul essai |
| Retour sur une réponse | **Opus 5.5** | Haiku éliminé (« pris en charge la gestion » grandit « je me suis occupée »). Sonnet : piste de reformulation écartée, donc vide. Opus : analyse et piste complètes, avec crochets à compléter | Faible : un seul essai |
| Bilan d'entretien | Sonnet 5.5 | **Non testé** : attribution inchangée | Aucune |

Opus ne sert que pour le résumé et le retour d'entretien, et uniquement si `AI_ALLOW_PREMIUM=true` (voir « Modifications »).

## Pourquoi Haiku et Sonnet n'ont pas produit de résumé

Le format de réponse n'est pas en cause : les 30 réponses ont été lues sans erreur (0 « réponse inexploitable »). Le résumé a bien été **proposé** par les trois modèles (Haiku 8 propositions dont 2 écartées, Sonnet 5 dont 1 écartée, Opus 6 dont 0), puis **écarté par le contrôle anti-invention** pour Haiku et Sonnet. Les textes écartés n'ont pas été conservés par l'essai : la cause exacte reste donc une déduction, étayée par trois constats.

1. **Le contrôle est strict sur le vocabulaire.** Un résumé est comparé à tout le CV et rejeté si un mot de certaines familles (niveau, gestion, développement, vente…) n'y figure pas. Testé localement sur cinq résumés plausibles et fidèles : trois sont rejetés pour des mots anodins (« je maîtrise Canva », « développer mes compétences », « vente » pour « vendeuse »). Les deux autres passent, parce qu'ils reprennent les mots du CV.
2. **Quand un résumé de Sonnet reste proche du texte d'origine, il passe** : en « amélioration », Sonnet a livré un résumé retenu (« Jeune diplômée en marketing, je recherche un poste dans ce domaine… »).
3. **Opus reprend les faits du CV presque mot pour mot** (poste, employeur, années, licence, tâches), donc il ne déclenche pas le contrôle. Haiku et Sonnet écrivent un résumé « commercial » plus naturel.

Le **prompt** a aussi sa part : il ne disait pas de s'en tenir aux mots du CV, ni de ne rendre qu'une seule proposition (Haiku et Sonnet ont ajouté des réécritures de puces hors sujet). Le prompt du résumé est donc renforcé (voir « Modifications »). Le **modèle** compte : Opus suit mieux la consigne de ne rien ajouter. Conclusion : Opus est retenu parce que c'est le seul dont le résultat est prouvé, mais ce choix est provisoire. Un test de contrôle de moins de 0,10 $ (résumé et adaptation, trois modèles, nouveau prompt, avec les propositions écartées enregistrées) dira si Sonnet suffit. Il demande votre autorisation.

## Limites de l'évaluation

- Une à deux réponses par cas et par modèle : les écarts nets sont fiables, les petits écarts ne le sont pas.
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
