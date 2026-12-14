# Règles de l'analyse ATS

Estimation par règles, sans intelligence artificielle. Aucun logiciel de recrutement précis n'est simulé ni n'a été testé. Le code de référence est `src/features/ats/engine.ts` et `keywords.ts`.

Chaque règle a un poids. **Acquise** : tout le poids. **À surveiller** : la moitié. **À corriger** : zéro. Une note est la part des points obtenus, sur 100.

## Compatibilité technique

| Critère | Règle | Poids |
|---|---|---|
| Lecture | Texte sélectionnable | 20 |
| Lecture | Tout le contenu saisi se retrouve dans le PDF (CV créés ici) | 10 |
| Lecture | Caractères lisibles | 5 |
| Structure | Rubrique « Expériences » reconnue | 10 |
| Structure | Rubriques « Formation » et « Compétences » reconnues | 6 chacune |
| Structure | Poste visé indiqué | 5 |
| Structure | Expériences datées | 8 |
| Structure | Dates écrites de la même façon | 4 |
| Coordonnées | Adresse e-mail | 10 |
| Coordonnées | Téléphone | 6 |
| Coordonnées | Ville | 3 |
| Coordonnées | Hors de l'en-tête (Word) | 6 |
| Mise en forme | Une seule colonne | 10 |
| Mise en forme | Ni tableau ni zone de texte (fichiers envoyés) | 8 |
| Mise en forme | Sans image ni photo | 5 |
| Mise en forme | Longueur : 1 à 2 pages | 6 |

Un fichier dont le texte est illisible plafonne à 20.

## Contenu

| Règle | Poids |
|---|---|
| Profil de 150 à 700 caractères | 15 |
| Chaque expérience est décrite | 15 |
| Au moins une réalisation sur trois contient un chiffre (les années ne comptent pas) | 20 |
| Lignes de 220 caractères au plus | 8 |
| Pas de « je » | 5 |
| Aucune ligne répétée | 5 |
| 5 à 25 compétences | 12 |
| Formation renseignée | 10 |

## Adéquation à une offre

Les termes sont tirés de l'annonce à l'aide d'un lexique et du repérage des sigles et noms d'outils. Un terme de la partie « exigences » pèse plus. La note est la part du poids des termes retrouvés dans le CV ; il en faut au moins trois pour qu'une note soit donnée. Un terme sans rapport peut être écarté d'un clic.

Limites : un synonyme absent du lexique n'est pas reconnu, un outil inconnu écrit en minuscules non plus.

## Verdict

85 et plus : très lisible. 70 à 84 : solide. 50 à 69 : à renforcer. Moins de 50 : à revoir.
