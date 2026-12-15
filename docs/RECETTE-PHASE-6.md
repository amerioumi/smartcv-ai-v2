# Recette de la phase 6 : suivi des candidatures

Aucun appel à l'IA ni aucune dépense dans cette recette.

## Préparer
1. Base et application démarrées (voir [ETAT.md](ETAT.md)) : http://localhost:3000.
2. `npm run recette:prepare` (si le compte n'existe pas encore), puis `npm run recette:candidatures` : neuf candidatures fictives, aux dates relatives à aujourd'hui.
3. Connexion : `recette@smartcv.local` / `Recette-SmartCV-2026!`.

## Parcours
| # | Action | Résultat attendu |
|---|---|---|
| 1 | Ouvrir **Candidatures** | Cinq colonnes, 9 cartes ; compteurs Actives 9, Envoyées 7, Entretiens 4, Offres 1 ; encadré **Rappels** : une relance en retard (Nova Santé), une pour aujourd'hui (Orbe Mobilité), deux entretiens à venir |
| 2 | Glisser « Maison Cobalt » vers **Envoyée** | La carte change de colonne, un message l'annonce ; une relance à 7 jours est programmée |
| 3 | Recharger la page | La carte est toujours dans « Envoyée » |
| 4 | Ouvrir la carte → **Historique** | « À préparer → Envoyée » avec la date |
| 5 | Sur une carte, changer l'**Étape** au menu | Même effet que le glisser-déposer (utile sur téléphone) |
| 6 | Dans Rappels, cliquer **Relancée** sur Nova Santé | Le rappel disparaît ; prochaine relance dans 7 jours ; « Relance effectuée » dans l'historique |
| 7 | **Ajouter** : laisser vide puis valider ; saisir une adresse « abc » | Messages d'erreur clairs ; rien n'est créé |
| 8 | **Ajouter** une candidature complète (CV, lettre, offre, recruteur, notes) | Elle apparaît dans la bonne colonne ; rechargée, tout est conservé |
| 9 | Rechercher « moreau », puis « marketing » ; filtrer par étape ; cocher **Relances à faire** ; changer le tri | Résultats cohérents ; **Réinitialiser** remet tout |
| 10 | Ouvrir une carte → **Archiver** | Elle quitte le tableau ; visible sous **Archivées** ; **Restaurer** la remet |
| 11 | Ouvrir une carte → **Supprimer** → Annuler, puis Supprimer | Confirmation demandée ; la carte et son historique disparaissent ; le CV lié existe toujours |
| 12 | Ouvrir le **Tableau de bord** | Candidatures actives, entretiens à venir, entonnoir et « Prochain entretien » correspondent à ce que vous venez de faire (aucun « exemple ») |
| 13 | Basculer en **mode clair**, puis réduire la fenêtre (téléphone) | Lisible, aucun débordement ; colonnes défilantes ; fiche utilisable |
| 14 | Créer un second compte, ouvrir Candidatures | Tableau vide : aucune donnée de l'autre compte |
| 15 | **Profil → Exporter mes données** | Le fichier contient `applications` et `applicationHistory` |

Pour repartir de zéro : supprimer les candidatures dans l'interface, puis relancer `npm run recette:candidatures`.
