# Scénario de démonstration pour la soutenance

Durée visée : **20 minutes** de présentation + démonstration, puis questions. Le plan est chronométré ; les parties 4 à 6 sont la démonstration en direct.

## Préparation (la veille)

- [ ] Ouvrir https://smartcv-ai-v2.vercel.app et vérifier `/api/health` (« ok »).
- [ ] **Réveiller le système** : se connecter, exporter un CV en PDF une fois (le premier export est le plus lent).
- [ ] Préparer un compte personnel avec un CV rempli (fictif) et quelques candidatures, **avant** la soutenance. Ne pas utiliser de vraies données personnelles à l'écran.
- [ ] Préparer **un compte neuf** pour montrer l'inscription (code d'invitation en main, boîte e-mail ouverte sur un second écran).
- [ ] Contrôler le budget IA restant (profil : consommation). Garder l'IA réelle pour 2 à 3 appels.
- [ ] Plan B : captures du [guide utilisateur](../guide/GUIDE-UTILISATEUR.md) et version locale (`npm run start`) prête.
- [ ] Charger le téléphone et ouvrir le site dessus.

## Déroulé

| Min | Partie | Contenu | Support |
|---|---|---|---|
| 0-2 | 1. Problème et objectif | Les CV sont rejetés par les logiciels de tri (ATS) ; candidater demande d'adapter chaque CV. SmartCV AI : créer, analyser, adapter, suivre, avec une IA qui **propose** et n'invente rien. Projet académique, gratuit. | README |
| 2-4 | 2. Fonctionnalités | Parcours complet d'un candidat en 8 fonctions | [AUDIT-FONCTIONNEL](AUDIT-FONCTIONNEL.md) |
| 4-8 | 3. Architecture et choix | Diagramme de déploiement ; pourquoi Next.js, PostgreSQL + sécurité par ligne, Claude à deux niveaux de modèle, déploiement 100 % gratuit | [DIAGRAMMES](DIAGRAMMES.md) §1-3, [BILAN-TECHNIQUE](BILAN-TECHNIQUE.md) |
| 8-10 | **4. Démo : compte** | Inscription avec code d'invitation, **e-mail reçu en direct**, confirmation, double authentification (aperçu) | site |
| 10-14 | **5. Démo : CV et IA** | Créateur : saisie, aperçu A4, modèles, photo ; export PDF et Word ; **analyse ATS** ; IA réelle : correction puis résumé (badge Claude, accord demandé, propositions une à une) | site |
| 14-16 | **6. Démo : candidatures et mobile** | Kanban, rappels, statistiques ; même écran sur le téléphone | site, téléphone |
| 16-18 | 7. Qualité et sécurité | 321 + 87 + 92 = 500 tests ; isolation par ligne (démonstration : un compte ne voit pas l'autre) ; plafond IA ; WCAG 0 violation | [BILAN-QUALITE](BILAN-QUALITE.md) |
| 18-19 | 8. Coûts et limites | 0 € d'hébergement ; IA : 0,39 $ dépensés au total, plafond 0,65 $ en production ; limites assumées | [COUTS-ET-LIMITES](COUTS-ET-LIMITES.md) |
| 19-20 | 9. Conclusion | Ce qui a été appris, suites possibles | – |

## Points forts à souligner

1. **Une IA contrôlée** : consentement avant envoi, minimisation des données (ni nom, ni e-mail, ni photo), plafonds en dollars, gardes contre les inventions, coût réel enregistré à chaque appel, simulation par défaut.
2. **Sécurité par conception** : isolation par ligne appliquée par la base elle-même (même une requête mal écrite ne verrait rien), en-têtes stricts, aucune clé dans le code.
3. **Qualité mesurée** : tests à trois niveaux, comparaison visuelle automatique à des maquettes validées, audit d'accessibilité automatique.
4. **Contrainte tenue** : tout fonctionne en gratuit (PDF, OCR, e-mails, base de données), avec adaptation au mode « serverless ».

## Questions probables et éléments de réponse

| Question | Réponse courte | Pour aller plus loin |
|---|---|---|
| Pourquoi PostgreSQL et pas une base NoSQL ? | Données relationnelles (CV, candidatures, historique), transactions, et surtout la sécurité par ligne native | [TECHNIQUE §4](../TECHNIQUE.md) |
| Comment empêchez-vous l'IA d'inventer ? | Cadre strict autour des données, sortie au format imposé, contrôles (chiffres, adresses, balises, familles de mots), relecture humaine proposition par proposition | [IA.md](../IA.md) |
| Et si la clé API fuit ? | Variable sensible Vercel, jamais journalisée, plafond de 0,65 $ côté application et limite mensuelle côté Anthropic, clé révocable | [SECURITE.md](../SECURITE.md) |
| Pourquoi deux modèles ? | Haiku pour les tâches courtes (moins de 0,001 $) et Sonnet pour la rédaction (≈ 0,005 à 0,01 $) : mesuré lors d'un essai comparatif | [EVALUATION-IA.md](../EVALUATION-IA.md) |
| Que se passe-t-il à 100 utilisateurs ? | Mesuré : 40 utilisateurs simultanés, 172 requêtes/s, 0 erreur en local ; en production les limites gratuites (Neon, Vercel Hobby) et le budget IA sont les vrais plafonds | [BILAN-QUALITE](BILAN-QUALITE.md) |
| Le RGPD ? | Consentements, export complet, suppression en cascade vérifiée table par table, journal anonymisé, rappels sur consentement | [SECURITE.md](../SECURITE.md) |
| Qu'est-ce qui n'est pas fait ? | Pas de paiement (volontaire), pas de test d'intrusion externe, Docker non testé, pas de test sur appareil physique | [COUTS-ET-LIMITES](COUTS-ET-LIMITES.md) |
| Quelles difficultés ? | PDF et OCR dans une fonction serverless (fichiers manquants dans le paquet, résolus par traçage explicite), déploiement Vercel refusé selon l'auteur du commit, boucle infinie du rendu « verre » trouvée par la mesure | [DECISIONS.md](../DECISIONS.md) |

## Plan de repli si la démonstration échoue

| Incident | Action |
|---|---|
| Site lent ou indisponible | Recharger ; sinon lancer la version locale et montrer les captures du guide |
| E-mail non reçu | Montrer le code dans la boîte de développement locale ; expliquer le SMTP |
| Limite d'IA atteinte | Montrer le simulateur (c'est le comportement de repli) et les coûts enregistrés dans le profil |
| Export PDF trop long | Enchaîner sur Word (0,5 s) et revenir au PDF ensuite |
