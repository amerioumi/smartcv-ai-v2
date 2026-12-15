# Recette fonctionnelle de l'assistant (phase 5)

À faire par l'utilisateur, dans l'interface, en local. **Chaque clic sur un bouton d'IA envoie une vraie demande facturée à Anthropic** (Claude). Le plafond d'essai est de 1 $ pour toute l'application, dépenses précédentes comprises (0,33 $ déjà consommés).

## Avant de commencer

1. L'application doit répondre sur http://localhost:3000. Sinon, dans un terminal du projet :
   - `node scripts/db.mjs start` (base de données),
   - `npm run build` si le code a changé, puis `node node_modules/next/dist/bin/next start -p 3000 -H 127.0.0.1`.
2. Compte d'essai (déjà créé, e-mail confirmé) : `recette@smartcv.local` / `Recette-SmartCV-2026!`. Il contient le CV « CV de recette — Chargée de projet digital » (Nora Fabre, personne fictive), avec des fautes et des formulations faibles voulues. Pour le recréer : `npm run recette:prepare` (ne supprime rien).
3. L'offre d'essai est dans [recette/offre-responsable-marketing-digital.txt](recette/offre-responsable-marketing-digital.txt) (Responsable marketing digital, entreprise fictive). Elle demande SEO, gestion de budget publicitaire et Google Ads, qui **ne figurent pas dans le CV** : l'assistant ne doit pas les inventer.
4. Modèles : Haiku 5.5 pour la correction, l'amélioration et l'adaptation ; Sonnet 5.5 pour le résumé, la lettre, les questions, les retours et le bilan.
5. Consommation, à tout moment : **Profil → Confidentialité → Consommation de l'assistant** (demandes et dollars du jour et du mois, détail par fonction, et plafond d'essai restant).

Ordre conseillé : 1 à 6 ci-dessous. Coût total attendu : environ 0,08 $ (jusqu'à 0,15 $ avec de vrais textes plus longs).

## 0. Accord de l'assistant

Le compte n'a pas encore donné son accord. Au premier clic sur un bouton d'IA, une fenêtre « Autoriser l'assistant » s'ouvre : elle indique que les textes sont envoyés à Anthropic (Claude), que nom, e-mail, téléphone, ville et photo ne sont pas transmis. Vérifiez cela, essayez « Pas maintenant » (rien ne part), puis « J'autorise ».

## 1. Correction orthographique (≈ 0,0003 $)

1. Documents → ouvrir « CV de recette » (ou Créateur).
2. Dans le panneau de l'assistant, cliquer **Corriger l'orthographe**. Le bouton affiche « Lecture du CV… » et les autres boutons sont bloqués.
3. Attendus : des propositions seulement orthographiques (« a » → « à », « newsletter » → « newsletters », « mise a jour » → « mise à jour »…). Chaque proposition se **modifie, accepte ou refuse**. Rien n'est appliqué sans votre clic.

## 2. Amélioration du CV (≈ 0,001 $)

Même panneau : **Améliorer les descriptions**. Attendus : des formulations plus professionnelles, **sans chiffre, outil ou responsabilité ajoutés** (le « 3 événements » existant peut être conservé, pas « 10 »). « j'ai aidé à » ne doit pas devenir « j'ai piloté ».

## 3. Résumé professionnel (≈ 0,006 $)

Même panneau : **Proposer un résumé**. Attendu : une seule proposition de deux à quatre phrases, tirée du CV (poste, employeurs, période, master, outils), sans qualité inventée ni « expert ».

## 4. Adaptation à une offre (≈ 0,001 $)

1. Adaptation → choisir le CV de recette, coller l'offre, **Analyser l'offre**. Cette analyse est faite par des règles, sans IA ni coût.
2. Puis **Proposer des reformulations** (« Lecture de l'annonce… »).
3. Attendus : compétences reclassées selon l'annonce, reformulations fidèles. **SEO, Google Ads et budget ne doivent pas apparaître comme acquis** ; ils restent signalés comme écarts. Une proposition peut manquer : le contrôle anti-invention écarte ce qui ajoute un fait absent du CV (le compte de propositions retenues est affiché).
4. Accepter quelques propositions, puis **Enregistrer la version adaptée** et **Comparer les versions**.

## 5. Lettre de motivation et export (≈ 0,01 $)

1. Lettres. CV de recette, Entreprise : `Les Jardins de Loire`, Poste : `Responsable marketing digital`, Destinataire (au choix), « Ce qui vous attire » : `leurs produits de jardin et leur démarche locale`, annonce : coller l'offre, Ton et Longueur au choix.
2. **Générer la lettre** (« Rédaction… »). Le texte est modifiable.
3. Attendus : une lettre fidèle au parcours ; la lettre ne dit pas que la personne maîtrise le SEO ni Google Ads ; une phrase peut avoir été retirée par le contrôle (le nombre est indiqué).
4. **Exporter** → PDF puis Word. Ouvrir les deux fichiers et vérifier le contenu et la mise en page.

## 6. Entretien complet : questions, retours, bilan (≈ 0,06 à 0,08 $)

1. Entretiens. CV de recette, Poste : `Responsable marketing digital`, Entreprise : `Les Jardins de Loire`, type Recruteur ou Métier, annonce facultative : coller l'offre. **Préparer mes questions**.
2. Répondre à la première question, par exemple : `Pendant trois ans chez Atelier Horizon, j'ai géré les réseaux sociaux et les newsletters. J'ai aidé à lancer le nouveau site e-commerce et j'organise trois événements clients par an. Je suis fière d'avoir structuré le suivi des statistiques avec Google Analytics.` puis **Obtenir un retour** (« Lecture… »).
3. Attendus : points forts, améliorations, note de 1 à 5 et piste de reformulation avec des **crochets à compléter** (« [résultat obtenu] »), sans fait inventé. Faire de même pour 2 ou 3 questions.
4. **Faire le bilan** (disponible après le premier retour). Attendus : synthèse, points forts, priorités.
5. Recharger la page : l'entretien et ses retours sont conservés dans l'historique.

## 7. Vérifier les protections

- **Quotas** : Profil → Confidentialité → Consommation. Les chiffres montent après chaque fonction. À 40 demandes par jour ou 0,50 $ par jour, l'assistant affiche « Vous avez atteint le nombre de demandes… » ou « La limite de dépense du jour est atteinte ».
- **Plafond d'essai persistant** : noter le total, redémarrer l'application (arrêter puis relancer le serveur), le total est identique. Un test automatisé le vérifie aussi.
- **Budget épuisé, sans dépense** : mettre `AI_TOTAL_CAP_USD=0.34` dans `.env`, redémarrer, cliquer sur une fonction d'IA : message « Le plafond d'essai de l'assistant est atteint… », aucun envoi à Anthropic. Remettre `AI_TOTAL_CAP_USD=1` ensuite.
- **Erreurs et délais** : chaque panne a son message en français (service très sollicité, indisponible, délai dépassé après 90 s, clé ou modèle mal configurés, réponse inexploitable, texte trop long, réseau coupé). Les données restent intactes. Aucun changement automatique de modèle.
- **Texte trop court** : annonce de moins de 80 caractères ou réponse de moins de 20 caractères : message d'erreur sans appel.

## Après la recette

- Pour revenir à la simulation, sans rien envoyer : `AI_PROVIDER=mock` dans `.env`, puis redémarrer.
- Notez les points à corriger : défaut de rédaction, invention passée, message d'erreur peu clair, lenteur. Les dépenses sont dans le profil ; le plafond de 1 $ ne sera relevé que sur votre demande.
