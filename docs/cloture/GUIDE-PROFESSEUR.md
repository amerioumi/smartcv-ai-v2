# Guide de démonstration pour le professeur

Ce guide permet d'évaluer SmartCV AI en une quinzaine de minutes, sans rien installer.

## 1. Accès

1. Ouvrez **https://smartcv-ai-v2.vercel.app** (ordinateur ou mobile).
2. Cliquez sur « Créer un compte » (`/inscription`).
3. Renseignez votre nom, votre adresse e-mail et un mot de passe, puis le **code d'invitation qui vous a été remis par l'étudiant** (l'inscription est fermée sans ce code, c'est voulu).
4. Un e-mail de SmartCV AI contient un **code à 6 chiffres** : saisissez-le pour confirmer votre compte. Pensez à regarder les indésirables si rien n'arrive en une minute.

Vous disposez ensuite d'un espace entièrement privé : personne d'autre, y compris les autres comptes, ne voit vos données. Le bouton « Supprimer mon compte » (Profil › Confidentialité) efface tout.

## 2. Ce qu'il faut savoir avant de tester

| Point | Explication |
|---|---|
| **Hébergement gratuit** | La première page après une pause peut mettre 1 à 3 s (la base de données se réveille). Le **premier export PDF** prend jusqu'à 10 s (le moteur de rendu démarre), les suivants environ 1 s. |
| **IA réelle, budget plafonné** | L'assistant utilise de vrais modèles Claude. Le budget total est plafonné à **0,65 $** pour tout le projet et à **100 appels par compte et par jour** : merci de n'en déclencher que quelques-uns. Un appel coûte entre 0,0003 et 0,01 $. Si la limite est atteinte, un message l'explique ; rien n'est facturé au-delà. |
| **Données** | L'assistant n'envoie à Anthropic ni votre nom, ni votre e-mail, ni votre téléphone, ni votre photo : seulement le contenu du CV (titre, résumé, expériences, compétences). Il demande votre accord avant le premier envoi. |
| **Pas de paiement** | La page « Tarifs » est une présentation : aucun paiement n'existe dans ce projet. |

## 3. Parcours conseillé (≈ 15 min)

| Min | Action | Ce que vous observez |
|---|---|---|
| 0-2 | Tableau de bord | Interface « verre liquide », cartes de synthèse vides pour un nouveau compte |
| 2-5 | **Créateur de CV** : créez un CV (nom, poste, deux expériences), changez de modèle et de couleur | Aperçu A4 mis à jour à la frappe, 3 modèles, jauge de complétude |
| 5-6 | **Exports** : « Exporter » puis PDF et Word | Fichiers fidèles à l'aperçu |
| 6-8 | **Analyse ATS** de ce CV | Score sur 100, critères détaillés, recommandations (calcul par règles, gratuit) |
| 8-9 | **Import** (facultatif) : déposez un de vos CV en PDF ou en Word | Extraction du texte, OCR en français pour les scans |
| 9-11 | **Assistant d'IA** dans le créateur : « Corriger l'orthographe », puis « Proposer un résumé » 💲 | Badge « Claude », propositions à accepter ou refuser une à une, garde-fous contre les inventions |
| 11-13 | **Adaptation à une offre** : collez une annonce 💲 | Retouches proposées sans inventer de compétence |
| 13-14 | **Candidatures** : ajoutez une candidature, faites-la avancer | Tableau Kanban, historique, statistiques, rappels |
| 14-15 | **Profil** : Confidentialité (consommation de l'IA, export des données), Sécurité (double authentification) | Transparence, sécurité, RGPD |

Vérifications possibles en passant : mot de passe oublié (e-mail réel), thème clair/sombre, affichage sur mobile, navigation au clavier.

## 4. Où se trouvent les preuves

| Question | Document |
|---|---|
| Toutes les fonctions sont-elles testées ? | [AUDIT-FONCTIONNEL.md](AUDIT-FONCTIONNEL.md) |
| Comment le système est-il construit ? | [TECHNIQUE.md](../TECHNIQUE.md), [DIAGRAMMES.md](DIAGRAMMES.md) |
| Pourquoi ces technologies ? | [BILAN-TECHNIQUE.md](BILAN-TECHNIQUE.md) |
| Tests, sécurité, performances | [BILAN-QUALITE.md](BILAN-QUALITE.md) |
| Combien ça coûte, quelles limites ? | [COUTS-ET-LIMITES.md](COUTS-ET-LIMITES.md) |
| Déroulé de la soutenance | [SOUTENANCE.md](SOUTENANCE.md) |
| Le code | dépôt privé GitHub du projet (accès sur demande à l'étudiant) |

## 5. En cas de problème

- **Pas d'e-mail** : attendre 1 minute, vérifier les indésirables, redemander le code depuis l'écran de confirmation.
- **« Trop d’essais »** : la protection contre les attaques s’est déclenchée ; patienter quelques minutes.
- **Message de limite de l'IA** : voir le point « IA réelle » ci-dessus ; les autres fonctions continuent de marcher.
- **Page lente après une pause** : recharger une fois.
- Pour toute autre anomalie, noter l'écran et l'heure et les transmettre à l'étudiant.
