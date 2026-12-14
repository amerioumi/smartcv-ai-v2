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

## Activer Claude

Dans `.env`, jamais dans Git :

```
AI_PROVIDER=claude
ANTHROPIC_API_KEY=…
AI_ALLOW_PAID_CALLS=true
AI_MODEL=claude-opus-5-5      # ou claude-sonnet-5-5, claude-haiku-5-5
```

Les trois premiers réglages sont nécessaires ensemble, sinon le simulateur reste en place. Redémarrer ensuite.

Pour Opus et Sonnet, le repli côté serveur est activé : si le modèle refuse une demande, le service d'Anthropic la
reprend avec un autre modèle, facturé à son propre tarif.

## Tarifs et coûts estimés

Tarifs relevés le 14 décembre 2026 sur `platform.claude.com/docs/en/about-claude/pricing`, en dollars par million
de tokens (entrée / sortie) : Opus 5.5 4 / 20, Sonnet 5.5 2 / 10, Haiku 5.5 0,10 / 0,50 (demandes jusqu'à
100 000 tokens). Les taxes et le change ne sont pas comptés.

Estimations à partir de la taille des demandes pour un CV de quatre expériences et une annonce de 3 000
caractères, avec une hypothèse sur la longueur des réponses, réflexion du modèle comprise. **Elles ne sont pas
mesurées** : les premiers appels réels les corrigeront.

| Fonction | Opus 5.5 | Sonnet 5.5 | Haiku 5.5 |
|---|---|---|---|
| Améliorer les descriptions | 0,07 $ | 0,035 $ | 0,002 $ |
| Corriger l'orthographe | 0,04 $ | 0,02 $ | 0,001 $ |
| Proposer un résumé | 0,03 $ | 0,015 $ | 0,001 $ |
| Adapter à une offre | 0,08 $ | 0,04 $ | 0,002 $ |
| Lettre de motivation | 0,05 $ | 0,025 $ | 0,0013 $ |
| Entretien complet (questions, 5 retours, bilan) | 0,20 $ | 0,10 $ | 0,005 $ |
| Candidature complète (tout ce qui précède, sauf la correction) | 0,43 $ | 0,22 $ | 0,011 $ |

L'analyse des attentes d'une annonce et les scores ATS sont calculés par des règles : ils ne coûtent rien.

## Maîtrise des dépenses

- Limites par personne : 40 demandes et 0,50 $ par jour, 5 $ par mois. Plafond global : 20 $ par mois.
  Réglables par `AI_USER_DAILY_CALLS`, `AI_USER_DAILY_USD`, `AI_USER_MONTHLY_USD`, `AI_GLOBAL_MONTHLY_USD`.
- Avant chaque appel, le coût de la réponse la plus longue est réservé (jusqu'à 0,17 $ sur Opus), puis remplacé
  par le coût réel. Près d'une limite, une demande peut donc être refusée alors qu'il reste un peu de marge.
- La même demande n'est pas renvoyée pendant 24 heures, ni deux fois en même temps.
- Pas de reprise automatique après un délai dépassé ou une coupure, pour ne pas payer deux fois.
- Après un délai dépassé, la facturation est inconnue : l'estimation maximale est comptée.
- Ces limites sont celles de l'application. Fixer aussi un plafond de dépense dans la console Anthropic.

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
- Une proposition qui ajoute un chiffre, un outil, un nom propre ou un titre absent du CV est écartée ; une phrase
  de lettre dans le même cas est retirée.
- **Ce contrôle par règles ne voit pas tout** : une responsabilité exagérée en mots courants lui échappe. Il ne
  s'applique pas aux questions, retours et bilans d'entretien. La relecture par la personne reste nécessaire.

## Limites connues

- Le simulateur fait des retouches mécaniques : il montre le parcours, pas la qualité d'un modèle.
- Les appels sont faits pendant la requête (pas de file d'attente), avec 90 secondes au plus.
- L'import d'un CV reste lu par des règles, sans IA.
- L'entretien est écrit uniquement.
- La page d'accueil garde « Bientôt » sur l'adaptation et les lettres tant que l'assistant est en simulation.
