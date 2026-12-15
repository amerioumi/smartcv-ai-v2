# Accessibilité et compatibilité (WCAG 2.2 AA)

## Contrôles automatiques (npm run test:e2e)
- **axe-core** (règles WCAG 2.0/2.1/2.2 A et AA) sur tous les écrans publics et privés, en clair et en sombre, sur ordinateur (1440 px) et mobile (390 px) : **0 violation** (tests/e2e/accessibilite.spec.ts).
- **Clavier** (tests/e2e/clavier.spec.ts) : lien « Aller au contenu » en premier arrêt ; fenêtres qui gardent le focus, se ferment avec Échap et le rendent ; **parcours de tous les arrêts de tabulation** des 10 écrans privés (ordinateur et mobile) : aucun élément focalisé n'est masqué ni hors écran (critère 2.4.11).
- **Reflux à 320 px** (zoom 400 %, critère 1.4.10) : aucun écran, public ou privé, ne défile horizontalement.

## Corrections de la phase 7
1. Lien d'évitement ajouté (critère 2.4.1) et cible `main` focalisable.
2. Tableau Kanban : zone défilante atteignable au clavier, nommée (région « Tableau des candidatures »).
3. Barre de navigation basse (mobile) : marge de défilement pour que le focus ne passe plus dessous.
4. Barres d'outils : retour à la ligne sous 340 px au lieu de déborder (53 px de débordement sur « Documents » à 320 px).

## Ce que ces outils ne remplacent pas
Un test avec un lecteur d'écran réel (NVDA, VoiceOver) et un parcours par une personne concernée : à faire en recette. Les contrastes sont contrôlés par axe sur les rendus réels, y compris sur le verre (clair et sombre).

## Compatibilité
Mise en page vérifiée à 1440 px (ordinateur), 820 px (tablette), 390 et 360 px (mobile) par les tests visuels, et à 320 px par le test de reflux. Le rendu « verre liquide » (réfraction) ne s'applique que dans les navigateurs Chromium ; Firefox et Safari gardent le flou, sans perte de lisibilité. Les modes clair et sombre, le mouvement réduit et la transparence réduite sont respectés. Le design validé n'a pas été modifié.
