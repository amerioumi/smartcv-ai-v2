# Checklist de recette manuelle

À cocher à la main, sur **ordinateur** et sur **mobile**. Les tests automatiques couvrent déjà l'essentiel (voir [AUDIT-FONCTIONNEL.md](AUDIT-FONCTIONNEL.md)) ; cette liste vérifie ce qu'ils ne voient pas : le ressenti, la lisibilité, la réception réelle des e-mails et le comportement sur un vrai appareil.

- Adresse : https://smartcv-ai-v2.vercel.app
- Prérequis : un code d'invitation (fichier `.local/prod/invitations.txt`, jamais dans Git) et une boîte e-mail accessible.
- **Coût de l'IA :** les cases marquées 💲 déclenchent un appel IA réel (≈ 0,0003 à 0,01 $ chacun, plafond global 0,65 $, 100 appels par compte et par jour). Ne les cocher que si l'on veut tester l'IA réelle.
- Appareils conseillés : un ordinateur (Chrome ou Edge, 1440 px), un téléphone (Chrome Android ou Safari iPhone). Tester au moins une fois en thème clair et en thème sombre (bouton soleil).

Notation : ☐ à faire · ✔ conforme · ✘ anomalie (noter l'écran et la capture).

## A. Compte et accès

| # | Étape | Attendu | PC | Mobile |
|---|---|---|---|---|
| A1 | Ouvrir l'accueil | Page chargée en moins de 3 s, décor et verre visibles | ☐ | ☐ |
| A2 | S'inscrire **sans** code d'invitation | Refus avec un message clair | ☐ | ☐ |
| A3 | S'inscrire avec un code valide | E-mail « code de confirmation » reçu en moins de 1 min (vérifier les indésirables) | ☐ | ☐ |
| A4 | Saisir un mauvais code, puis le bon | Mauvais code refusé (3 essais), bon code accepté | ☐ | ☐ |
| A5 | Se déconnecter puis se reconnecter | Retour au tableau de bord | ☐ | ☐ |
| A6 | « Mot de passe oublié » avec l'adresse du compte | E-mail avec un code ; nouveau mot de passe accepté ; ancien refusé | ☐ | ☐ |
| A7 | « Mot de passe oublié » avec une adresse inconnue | Même message qu'en A6, **aucun** e-mail | ☐ | ☐ |
| A8 | Profil › Sécurité : activer la double authentification (application TOTP) | QR code, codes de secours, connexion suivante demande le code | ☐ | ☐ |
| A9 | Profil › Confidentialité : exporter mes données | Fichier téléchargé | ☐ | ☐ |

## B. Créateur de CV

| # | Étape | Attendu | PC | Mobile |
|---|---|---|---|---|
| B1 | Nouveau CV, remplir identité, expérience, formation, compétences | « Enregistré » s'affiche ; l'aperçu A4 suit la frappe (mobile : onglets Éditer / Aperçu) | ☐ | ☐ |
| B2 | Changer de modèle (Colonne, Classique, Latéral) et de couleur | L'aperçu change immédiatement, texte lisible | ☐ | ☐ |
| B3 | Ajouter une photo, la recadrer, la masquer, la supprimer | Photo visible sur la première page seulement ; masquée = absente de l'aperçu et des exports | ☐ | ☐ |
| B4 | Zoom de l'aperçu | Le CV grossit sans déborder de l'écran | ☐ | ☐ |
| B5 | Versions : enregistrer puis restaurer | L'ancienne version revient | ☐ | ☐ |
| B6 | Exporter en PDF | Fichier A4 fidèle à l'aperçu (premier export jusqu'à 10 s) | ☐ | ☐ |
| B7 | Exporter en Word | Fichier .docx qui s'ouvre dans Word, mise en page proche | ☐ | ☐ |
| B8 | Recharger la page | Rien n'est perdu | ☐ | ☐ |

## C. Import et analyse

| # | Étape | Attendu | PC | Mobile |
|---|---|---|---|---|
| C1 | Importer un CV PDF (avec texte) | Brouillon avec rubriques reconnues, à relire | ☐ | ☐ |
| C2 | Importer un CV Word | Idem | ☐ | ☐ |
| C3 | Importer un PDF numérisé (OCR) | Texte reconnu en moins de 10 s, coordonnées retrouvées | ☐ | ☐ |
| C4 | Importer un fichier non pris en charge ou trop gros | Message d'erreur clair, rien d'enregistré | ☐ | ☐ |
| C5 | Analyse ATS d'un CV | Score sur 100, critères, recommandations ; aucun coût | ☐ | ☐ |
| C6 | Coller une offre d'emploi (trop courte, puis complète) | Trop courte : refus ; complète : attentes détectées | ☐ | ☐ |

## D. Assistant d'IA 💲

| # | Étape | Attendu | PC | Mobile |
|---|---|---|---|---|
| D1 | Cliquer « Corriger l'orthographe » | Fenêtre « Autoriser l'assistant » (rien n'est envoyé avant) ; badge « Claude » | ☐ | ☐ |
| D2 | Accepter, voir les propositions | Chaque proposition s'accepte ou se refuse ; accepter modifie le CV | ☐ | ☐ |
| D3 | « Proposer un résumé », « Améliorer les descriptions » | Propositions plausibles, sans chiffre inventé | ☐ | ☐ |
| D4 | Adapter à une offre | Retouches proposées, CV adapté enregistré comme nouveau document | ☐ | ☐ |
| D5 | Lettre de motivation (entreprise, poste, ton, longueur) | Lettre cohérente avec le CV, modifiable, exportable | ☐ | ☐ |
| D6 | Entretien : questions, répondre, retour | Retour utile ; bilan en fin de séance | ☐ | ☐ |
| D7 | Profil › Confidentialité : consommation de l'assistant | Appels et coût affichés, jamais « simulation » en production | ☐ | ☐ |
| D8 | Dépasser 100 appels dans la journée (à vérifier en IA simulée ou en local, avec AI_USER_DAILY_CALLS réglé bas : en ligne, cela consommerait le budget) | Refus clair, aucun appel supplémentaire | ☐ | ☐ |

## E. Candidatures

| # | Étape | Attendu | PC | Mobile |
|---|---|---|---|---|
| E1 | Ajouter une candidature | Apparaît dans « À préparer » | ☐ | ☐ |
| E2 | La faire avancer (envoyée, entretien, offre, refus) | La colonne change, l'historique s'enrichit | ☐ | ☐ |
| E3 | Date de relance dépassée | Rappel visible en haut | ☐ | ☐ |
| E4 | Statistiques | Compteurs et taux de réponse cohérents | ☐ | ☐ |
| E5 | Profil › Notifications : activer les rappels par e-mail, puis se désabonner depuis le lien d'un e-mail | Consentement enregistré ; le lien désactive | ☐ | ☐ |
| E6 | Supprimer une candidature | Confirmation demandée, suppression définitive | ☐ | ☐ |

## F. Interface, accessibilité, robustesse

| # | Étape | Attendu | PC | Mobile |
|---|---|---|---|---|
| F1 | Bascule clair / sombre | Tout reste lisible (contraste) | ☐ | ☐ |
| F2 | Navigation au clavier (Tab, Entrée, Échap) | « Aller au contenu » au premier Tab, focus toujours visible, fenêtres refermables à Échap | ☐ | – |
| F3 | Zoom du navigateur à 200 % puis 400 % | Aucun contenu coupé, pas de défilement horizontal | ☐ | – |
| F4 | Mobile : barre du bas | Aucune zone masquée derrière la barre ; boutons faciles à toucher | – | ☐ |
| F5 | Mobile : rotation de l'écran | Mise en page adaptée | – | ☐ |
| F6 | Option système « réduire les animations » | Animations atténuées | ☐ | ☐ |
| F7 | Couper le réseau puis recharger | Page « hors ligne » claire | ☐ | ☐ |
| F8 | Page inexistante (`/nimporte-quoi`) | Page « introuvable » dans le style du site | ☐ | ☐ |
| F9 | Tenter d'ouvrir `/dev/boite-mail` en ligne | Page « introuvable » (boîte réservée au local) | ☐ | ☐ |

## G. Isolation et confidentialité

| # | Étape | Attendu |
|---|---|---|
| G1 | Avec deux comptes, copier l'adresse d'un CV du compte 1 et l'ouvrir connecté au compte 2 | Accès refusé ou page introuvable |
| G2 | Ouvrir `/tableau-de-bord` déconnecté | Redirection vers la connexion |
| G3 | Supprimer le compte (Profil › Confidentialité) | Toutes les données disparaissent ; reconnexion impossible |

## Compte rendu

Date : …… · Testeur : …… · Appareils : …… · Anomalies : ……
