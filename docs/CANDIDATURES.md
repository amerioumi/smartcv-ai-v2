# Suivi des candidatures (phase 6)

## Ce que fait l'écran
`/candidatures` : un tableau à cinq colonnes (À préparer, Envoyée, Entretien, Offre reçue, Refusée), des rappels, une recherche, des filtres et un tri. Le tableau de bord (`/tableau-de-bord`) affiche les mêmes données : candidatures actives, entretiens à venir, entonnoir, prochain entretien.

| Besoin | Réalisation |
|---|---|
| Glisser-déposer | Une carte se dépose sur une colonne (HTML5) ; le menu « Étape » de la carte fait la même chose (mobile, clavier). Le déplacement est immédiat, annulé si le serveur refuse. |
| Création, modification | Fiche en fenêtre : entreprise, poste, étape, dates, CV, lettre, offre (adresse et texte), recruteur (nom, e-mail, téléphone), notes. |
| Archivage, suppression | Archiver masque la candidature (vue « Archivées », restaurable). Supprimer demande une confirmation et efface l'historique ; le CV et la lettre ne sont pas touchés. |
| Historique | Table `application_event` : création, changements de statut, relances, archivage, restauration. Visible dans la fiche. |
| Rappels | Calculés à partir des dates (aucun envoi d'e-mail) : relances échues ou dans les 7 jours, entretiens des 7 prochains jours. « Relancée » enregistre l'événement et reprogramme à 7 jours. |
| Recherche, filtres, tri | Recherche sans accent ni casse (entreprise, poste, contact, notes, offre) ; filtres par étape, CV, relances à faire, archivées ; tri par date de modification, entreprise, relance, entretien. |
| Statistiques | `statsOf` (model.ts) : états actuels et étapes déjà atteintes (d'après l'historique) ; taux de réponse = (entretien ou offre) / envoyées. Aucun chiffre inventé : sans candidature, tout vaut zéro. |

## Règles de suivi (store.ts, `settle`)
- Passer en « Envoyée » date l'envoi (aujourd'hui) s'il n'est pas renseigné, et programme une relance 7 jours après si aucune n'est fixée.
- « Offre reçue » et « Refusée » ferment le suivi : plus de relance.
- Un rappel d'entretien ne concerne que les candidatures en « Entretien » avec une date à venir.
- Les dates sont des dates du calendrier de Paris (`AAAA-MM-JJ`, et `AAAA-MM-JJ HH:MM` pour l'entretien, sans fuseau) : l'affichage ne dépend pas du fuseau du serveur.

## Données et sécurité
- Tables `application` et `application_event` (migrations 0011 et 0012). Sécurité par ligne : chaque compte ne lit et n'écrit que ses lignes ; une candidature ne peut citer que le CV et la lettre du même compte (contrôlé par la base).
- Supprimer un CV ou une lettre conserve la candidature, sans lien. Supprimer le compte supprime tout (cascade).
- Limite : 500 candidatures par compte. Saisies validées côté serveur (`applicationInput`) : adresse d'offre en http(s) seulement, e-mail, dates réelles, longueurs.
- Incluses dans l'export RGPD (`applications`, `applicationHistory`).
- Aucun appel à l'IA dans cette phase.

## Tests
- `tests/unit/applications.test.ts` : validation, dates, recherche, filtres, tri, rappels, statistiques.
- `tests/integration/applications.test.ts` : persistance, historique, règles de suivi, isolement entre comptes (y compris contournement direct en base), limite, export.
- `tests/e2e/candidatures.spec.ts` : parcours complet (ajout, glisser-déposer, menu, rappels, recherche, filtres, tri, archivage, suppression, rechargement, deuxième compte, tableau de bord, mobile).
- `tests/approved/candidatures.spec.ts` : références visuelles du suivi (3 formats × 2 thèmes), propres à l'écran ; la fenêtre de la fiche n'a pas de référence (elle cache le témoin de rendu) et est couverte par les tests de parcours.
- Tableau de bord : toujours comparé à la maquette, avec les états vides du compte d'exemple (tests/visual/approved-changes.ts).
