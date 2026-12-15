# Assistant d'intelligence artificielle (phase 5)

## État

L'assistant fonctionne avec un **simulateur** (réglage par défaut). Aucun appel à un prestataire n'a été fait et
rien n'est facturé. Le fournisseur Claude est écrit et vérifié contre un faux service local : sa conformité à
l'API réelle reste à confirmer par un premier essai payant.

## Architecture

```
écran → action serveur → service (accord, cache, limites, réservation) → fournisseur → contrôle → écran
```

| Fichier | Rôle |
|---|---|
| `src/server/ai/provider.ts` | Interface fournisseur : simulateur ou Claude |
| `src/server/ai/tasks.ts` | Pour chaque fonction : consigne, forme exigée, contrôle, réponse du simulateur |
| `src/server/ai/service.ts` | Point de passage unique : accord, cache, limites, comptabilité |
| `src/server/ai/redact.ts` | Ce qui est transmis, et le masquage des coordonnées |
| `src/server/ai/guard.ts` | Contrôle « rien d'inventé » |
| `src/server/ai/pricing.ts` | Tarifs par modèle |

Pour ajouter un fournisseur, écrire un objet `Provider` et le choisir dans `getProvider()`.

## Un modèle par fonction

| Niveau | Modèle | Fonctions |
|---|---|---|
| Simple | Claude Haiku 5.5 | correction d'orthographe, amélioration, adaptation à une offre |
| Complexe | Claude Sonnet 5.5 | résumé, lettre, questions et retour d'entretien, bilan d'entretien (non testé) |
| Premium | Claude Opus 5.5 | aucune fonction : Sonnet a suffi partout |

La répartition est dans `src/server/ai/routing.ts`. `AI_TASK_MODELS=adapt=claude-haiku-5-5,…` change une
fonction sans toucher au code. Confier une fonction à Opus exige en plus `AI_ALLOW_PREMIUM=true`, sinon
l'application refuse de démarrer quand les appels payants sont activés (aucun repli vers un autre modèle).
Cette répartition vient de l'essai comparatif du 15 décembre 2026 : voir [EVALUATION-IA.md](EVALUATION-IA.md).
Elle est celle recommandée après le test de contrôle ; l'utilisateur l'a validée à titre provisoire. Exemple de
réattribution : `AI_TASK_MODELS=adapt=claude-sonnet-5-5,summary=claude-haiku-5-5`.

**Aucun changement automatique de modèle.** Le repli côté serveur d'Anthropic (`fallbacks`) n'est pas demandé :
un modèle qui refuse ou échoue donne une erreur, jamais une reprise sur un autre modèle.

Identifiants et tarifs relevés le 14 décembre 2026 dans la documentation officielle d'Anthropic (pages des
modèles et des tarifs de `platform.claude.com/docs`).

## Activer Claude

Dans `.env`, jamais dans Git :

```
AI_PROVIDER=claude
ANTHROPIC_API_KEY=…
AI_ALLOW_PAID_CALLS=true
```

Les trois réglages sont nécessaires ensemble, sinon le simulateur reste en place. Redémarrer ensuite.

## Tarifs et coûts estimés

En dollars par million de tokens (entrée / sortie) : Haiku 5.5 0,10 / 0,50 (demandes jusqu'à 100 000 tokens),
Sonnet 5.5 2 / 10, Opus 5.5 4 / 20. Les taxes et le change ne sont pas comptés.

Coûts **mesurés** lors de l'essai du 15 décembre 2026, sur des CV fictifs courts (environ 1 300 tokens en entrée) : avec de vrais CV et de vraies annonces, prévoir 1,5 à 2 fois plus. Le bilan d'entretien n'a pas été mesuré (estimation).

| Fonction | Modèle | Coût moyen mesuré |
|---|---|---|
| Corriger l'orthographe | Haiku | 0,0003 $ |
| Améliorer les descriptions | Haiku | 0,0007 $ |
| Adapter à une offre | Haiku | 0,0009 $ |
| Proposer un résumé | Sonnet | 0,0055 $ |
| Lettre de motivation | Sonnet | 0,009 $ |
| Questions d'entretien (5) | Sonnet | 0,006 $ |
| Retour sur une réponse | Sonnet | 0,009 $ |
| Entretien complet (questions, 5 retours, bilan estimé 0,015 $) | Sonnet | environ 0,07 $ |
| Candidature complète (adaptation, amélioration, résumé, lettre, entretien) | | environ 0,08 $ |

Dépenses d'essai : 0,2797 $ puis 0,0480 $, soit 0,3277 $ sur le plafond de 1 $. Il reste 0,6723 $, soit environ huit candidatures complètes sur CV courts, quatre à cinq avec de vrais CV.

L'analyse des attentes d'une annonce et les scores ATS sont calculés par des règles : ils ne coûtent rien.

## Maîtrise des dépenses

- **Plafond d'essai : 1 $ au total** (`AI_TOTAL_CAP_USD`), depuis le début et pour tous les comptes, essai
  comparatif compris. Une fois atteint, l'assistant refuse toute demande payante tant qu'il n'est pas relevé.
- Limites par personne : 40 demandes et 0,50 $ par jour, 5 $ par mois. Plafond global : 20 $ par mois.
  Réglables par `AI_USER_DAILY_CALLS`, `AI_USER_DAILY_USD`, `AI_USER_MONTHLY_USD`, `AI_GLOBAL_MONTHLY_USD`.
- **Contrôle préalable** : le coût le plus fort de la demande est réservé avant l'envoi ; s'il ne tient pas sous
  les plafonds, rien ne part. Il est ensuite remplacé par le coût réel. Près d'une limite, une demande peut donc
  être refusée alors qu'il reste un peu de marge.
- **Reprises** : une seule, et seulement quand le service répond qu'il est saturé (429 ou 529). Chaque envoi est
  compté. Pas de reprise après un délai dépassé ou une coupure, pour ne pas payer deux fois.
- Après un délai dépassé, la facturation est inconnue : l'estimation maximale est comptée.
- La même demande n'est pas renvoyée pendant 24 heures, ni deux fois en même temps.
- Ces limites sont celles de l'application : l'estimation du coût d'entrée est volontairement large mais reste
  une estimation. Fixer aussi un plafond de dépense dans la console Anthropic.

## Données transmises

Transmis, avec l'accord de la personne : titre, résumé, expériences (employeurs compris), formations sans le nom
des établissements, compétences, langues, certifications, annonce, motivation, réponses d'entretien.

Non transmis : nom, e-mail, téléphone, ville, photo, destinataire d'une lettre. Les adresses, numéros et le nom
repérés dans les textes libres sont masqués.

Conditions d'Anthropic consultées le 14 décembre 2026 : entrées et sorties effacées sous 30 jours (jusqu'à
2 ans pour une demande signalée), pas d'entraînement par défaut, conservation nulle sur accord commercial,
traitement possible hors de l'Union européenne. Un accord de traitement des données reste à signer avant une
mise en service.

Dans l'application : consommation et résultats en base, isolés par compte. Les résultats sont effacés au bout
d'un jour (à la demande suivante) ou au retrait de l'accord.

## Protections et leurs limites

- Le texte de la personne et l'annonce sont placés entre des balises, qu'ils ne peuvent pas refermer, avec la
  consigne de n'y suivre aucune instruction. Le modèle n'a aucun outil : au pire, il produit un texte inadapté.
- La forme de chaque réponse est validée ; le texte « avant » est toujours relu dans le CV.
- Une proposition qui ajoute un chiffre, un outil, un nom propre ou un titre absent du CV est écartée.
- **Responsabilités** : la consigne interdit de grandir un rôle, et un contrôle écarte une réécriture qui
  ajoute un vocabulaire de pilotage, de paternité, d'autonomie, de niveau ou de résultat absent du passage et de
  son poste, ou qui transforme « participé » ou « aidé » en action personnelle. Une correction d'orthographe qui
  change les mots est écartée.
- Dans une lettre, les phrases qui s'attribuent un rôle ou un niveau absent du CV sont retirées ; dans un retour
  d'entretien, la reformulation proposée est effacée dans le même cas.
- Sous les propositions, l'écran rappelle de vérifier que la formulation dit le rôle réel.
- **Ce contrôle reconnaît des mots, pas le sens** : une exagération dite autrement lui échappe, et il peut
  écarter à tort une bonne reformulation. Il ne s'applique ni aux questions ni aux bilans d'entretien. La
  relecture par la personne reste nécessaire.

## Limites connues

- Le simulateur fait des retouches mécaniques : il montre le parcours, pas la qualité d'un modèle.
- Les appels sont faits pendant la requête (pas de file d'attente), avec 90 secondes au plus.
- L'import d'un CV reste lu par des règles, sans IA.
- L'entretien est écrit uniquement.
- La page d'accueil garde « Bientôt » sur l'adaptation et les lettres tant que l'assistant est en simulation.

## Correction d'orthographe : tous les champs, un contrôle dédié (15 déc. 2026)

**Incident de recette.** « Charger de projet digital » et « aujourdoui » n'étaient pas corrigés, et l'écran annonçait « rien à changer ». Causes :
1. Le format des propositions ne connaissait que le résumé, le titre, les puces et les compétences : intitulés de postes, périodes, formations, langues, certifications et rubriques libres n'avaient aucune cible.
2. La seule proposition faite (le résumé, où « et ses clients » devenait « à ses clients ») était une réécriture, correctement écartée, mais le message disait toujours « ajoutaient des informations absentes » puis « rien à changer ».
3. L'ancien contrôle coupait « aujourd'hui » à l'apostrophe, et appliquait aussi le contrôle des faits (qui refuse à tort « responsble » → « responsable »).

**Corrections.** Douze cibles (titre, résumé, poste, période, puces, diplôme, période de formation, compétences, langues, certifications, titre et texte de rubrique) ; la relecture est faite sur le CV enregistré (le texte est vidé avant l'envoi). Le contrôle propre à la correction (`spellingProblems`, guard.ts) aligne mot à mot le texte d'origine et le texte corrigé : accents, lettres inversées ou oubliées, accords (terminaisons), conjugaison, apostrophes, mots collés ou séparés, mot-outil oublié ou répété sont acceptés ; tout mot ajouté, chiffre, année ou niveau modifié, synonyme, titre ou rang changé (« junior » → « senior »), reformulation (« et » → « à ») est refusé. Le contrôle anti-invention reste actif sur l'amélioration, le résumé et l'adaptation. Les messages distinguent « rien trouvé » (liste des champs relus) de « tout écarté » (raison donnée : fait ajouté, réécriture, passage protégé).

Tests : `tests/unit/ai-correct.test.ts` (rejeu de l'incident, 25 corrections acceptées, 16 refusées, couverture des champs, application au bon champ) et un e2e dans `ia.spec.ts` (fautes dans tous les champs, enregistrement vérifié en base).
