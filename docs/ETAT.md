# État d'avancement

Mis à jour le 15 décembre 2026 (essai comparatif réalisé). Ce document permet de reprendre le travail sans l'historique des conversations.

## Où en est le projet

| Phase | État |
|---|---|
| 0 à 4 (socle, comptes, CV, documents, import et analyse ATS) | Validées, consolidées (étiquettes `phase-N` et `phase-N-consolidee`) |
| 5 : assistant d'IA | Réalisée et validée **en simulation**. Optimisation avant activation faite (un modèle par fonction, plafond d'essai, contrôle renforcé, protocole comparatif). **Essai comparatif réel fait le 15 décembre 2026** : 30 appels, 0,2797 $ dépensés sur le plafond de 1 $ (reste 0,7203 $). L'application est restée en simulation (`AI_PROVIDER=mock`). **Évaluation détaillée, test de contrôle (0,0480 $) et routage définitif recommandé** (voir [EVALUATION-IA.md](EVALUATION-IA.md)) : Haiku pour correction, amélioration et adaptation, Sonnet pour le reste, aucun Opus. Total dépensé 0,3277 $ sur 1 $. En attente de la validation définitive de l'utilisateur |
| 5 : clôture | **Validée le 15 décembre 2026** après la recette manuelle avec l'IA réelle (étiquette `phase-5-validee`). Consommation cumulée : 0,3371 $ sur 1 $ (50 appels : 40 d'essai, 10 de recette) |
| 6 : candidatures | **Validée le 15 décembre 2026** après recette (étiquette `phase-6-validee`, références visuelles `candidatures-*` validées) : suivi Kanban réel, historique, rappels, statistiques, tableau de bord réel. Voir [CANDIDATURES.md](CANDIDATURES.md) et [RECETTE-PHASE-6.md](RECETTE-PHASE-6.md) |
| 7 : sécurité, performances, accessibilité, production | **Validée le 15 décembre 2026 pour le développement local** (étiquette `phase-7-validee`, réserves : Docker non testé, pas de test d'intrusion externe, production non validée) : audit ([SECURITE.md](SECURITE.md)), mesures ([PERFORMANCES.md](PERFORMANCES.md)), accessibilité ([ACCESSIBILITE.md](ACCESSIBILITE.md)), production, sauvegarde testée et liste de contrôle ([PRODUCTION.md](PRODUCTION.md)). Rien n'est déployé ni souscrit. |

## Prochaines étapes, dans l'ordre

Faites : phase 5 clôturée (recette de l'IA réelle validée, étiquette `phase-5-validee`, 0,3371 $ sur 1 $) ; phase 6 réalisée.

À faire :

1. Phase 7 : relire le bilan, trancher les décisions de [PRODUCTION.md](PRODUCTION.md) (section 9, « À faire par vous »), puis valider.
2. Facultatif : donner au contrôle de l'IA le titre du poste visé, pour accepter « je recherche un poste de … » dans un résumé adapté.
3. **Phase 8 révisée** (projet académique, plus de monétisation) : déploiement gratuit sur **Vercel Hobby + Neon + Gmail** (choix validé). Code adapté et testé en local ; guide : [DEPLOIEMENT-VERCEL.md](DEPLOIEMENT-VERCEL.md). **En ligne : https://smartcv-ai-v2.vercel.app** (IA en simulation, inscription sur invitation). Gmail configuré, parcours inscription, confirmation et réinitialisation vérifié en ligne, contrôles en ligne et non-régression locale (306 tests, 87 e2e, 92 visuels) au vert. IA réelle active en production (essai : 0,000472 $). **Clôture académique rédigée** dans [cloture/](cloture/) (audit, recette, guide du professeur, soutenance, diagrammes, bilans, coûts et limites), [TECHNIQUE.md](TECHNIQUE.md) et [guide/GUIDE-UTILISATEUR.md](guide/GUIDE-UTILISATEUR.md) ; **en attente de la validation finale** avant l'étiquette `phase-8-validee`.

## Décisions validées

- Design « Horizon Liquid Glass » : `design-preview/` est la référence et ne se modifie jamais.
- Un modèle par fonction : Haiku 5.5 (correction, amélioration, adaptation), Sonnet 5.5 (résumé, lettre, questions, retour d’entretien, bilan), aucun Opus (réservé à `AI_ALLOW_PREMIUM=true`) ; routage validé à titre provisoire (voir EVALUATION-IA.md). Aucun changement automatique de modèle.
- Plafond d'essai global de 1 $, coût maximal réservé avant chaque appel, reprises comptées.
- Références visuelles de l'ATS, de l'adaptation, des lettres et des entretiens validées (24 images dans `tests/approved/__screens__/`). Pour les refaire après un changement accepté : `npm run visual:approve` (ou `-- ai.spec`).
- Écran des lettres : « Ton » et « Longueur » sont au-dessus de leurs boutons, ce qui s'écarte de la maquette sur ce point précis.

## Limites connues

- Incident corrigé en ligne (16 décembre 2026) : l'analyse ATS d'un fichier échouait sur Vercel (« Connexion impossible ») parce que la fonction /api/analyses n'embarquait pas playwright-core ; les tests locaux ne peuvent pas voir ce type d'erreur, propre au traçage de l'hébergeur. Correctif dans next.config.ts ; `npm run vercel:check` teste désormais aussi l'import et l'analyse ATS. Toute nouvelle route qui charge des fichiers à l'exécution doit être ajoutée à outputFileTracingIncludes et vérifiée en ligne.
- **Version 2.0.1 préparée, en attente de validation manuelle** (16 décembre 2026, aucune étiquette posée) : seconde correction (contrôle de la correction d'orthographe de l'IA : élisions et numéro de ligne décalé), huit fonctions IA essayées en réel pour 0,0376 $, historique des dépenses expliqué (production : 16 appels, 0,0563 $ sur 0,65 $), 321 + 87 + 92 tests réussis. Voir [CHANGELOG.md](../CHANGELOG.md) et [cloture/VALIDATION-v2.0.1.md](cloture/VALIDATION-v2.0.1.md).
- La qualité des modèles n'est pas mesurée : tout vient du simulateur et d'un faux service local. Les coûts sont des estimations. La conformité du fournisseur Claude à l'API réelle reste à confirmer par le premier essai.
- Le contrôle contre l'exagération repose sur des familles de mots : il peut laisser passer une exagération dite autrement, ou écarter à tort une bonne reformulation. La relecture humaine reste nécessaire.
- Un accord de traitement des données avec Anthropic reste à signer avant une mise en service ; le traitement peut avoir lieu hors de l'Union européenne.
- Phase 4 : OCR en français sur 3 pages et 90 secondes, photo non extraite d'un scan, PDF de plus de 15 pages refusés, mots-clés limités à un lexique.
- Captures visuelles : les captures de page entière montrent la barre mobile au milieu et un décor qui s'arrête ; c'est un effet de capture. Un test (`ia.spec.ts`, « sur mobile ») mesure l'écran réel : aucun débordement, rien sous la barre du bas.
- Captures ignorées à la comparaison avec les maquettes : 24, soit 4 écrans × 3 formats × 2 thèmes (ATS, adaptation, lettres, entretiens). Leur contenu réel diffère de la maquette ; ils sont comparés à leurs propres références validées.

## Reprendre le travail

- Base : `node scripts/db.mjs start` (PostgreSQL, port 5433).
- Application : `npm run build` puis `node node_modules/next/dist/bin/next start -p 3000 -H 127.0.0.1`, santé sur `/api/health`.
- Contrôle complet : `npm run check`, puis `npm run visual:check`. Toujours `npm run build` avant les tests de navigateur après un changement de code.
- La machine manque de mémoire : une seule tâche lourde à la fois, sorties courtes, journaux dans `.local/logs/`.
- `.env` contient des secrets : ne jamais l'afficher ni le versionner.

Documents liés : [ARCHITECTURE.md](ARCHITECTURE.md), [DECISIONS.md](DECISIONS.md), [IA.md](IA.md), [PROTOCOLE-IA.md](PROTOCOLE-IA.md), [ATS.md](ATS.md).
