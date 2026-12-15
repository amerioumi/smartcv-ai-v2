# État d'avancement

Mis à jour le 15 décembre 2026 (essai comparatif réalisé). Ce document permet de reprendre le travail sans l'historique des conversations.

## Où en est le projet

| Phase | État |
|---|---|
| 0 à 4 (socle, comptes, CV, documents, import et analyse ATS) | Validées, consolidées (étiquettes `phase-N` et `phase-N-consolidee`) |
| 5 : assistant d'IA | Réalisée et validée **en simulation**. Optimisation avant activation faite (un modèle par fonction, plafond d'essai, contrôle renforcé, protocole comparatif). **Essai comparatif réel fait le 15 décembre 2026** : 30 appels, 0,2797 $ dépensés sur le plafond de 1 $ (reste 0,7203 $). L'application est restée en simulation (`AI_PROVIDER=mock`). **Évaluation détaillée, test de contrôle (0,0480 $) et routage définitif recommandé** (voir [EVALUATION-IA.md](EVALUATION-IA.md)) : Haiku pour correction, amélioration et adaptation, Sonnet pour le reste, aucun Opus. Total dépensé 0,3277 $ sur 1 $. En attente de la validation définitive de l'utilisateur |
| 5 : clôture | **Validée le 15 décembre 2026** après la recette manuelle avec l'IA réelle (étiquette `phase-5-validee`). Consommation cumulée : 0,3371 $ sur 1 $ (50 appels : 40 d'essai, 10 de recette) |
| 6 : candidatures | **En cours** (commencée le 15 décembre 2026 sur validation de l'utilisateur) |

## Prochaines étapes, dans l'ordre

Faites : clé configurée par l’utilisateur, vérifiée, essai comparatif de 30 appels (0,2797 $) puis test de contrôle de 10 appels (0,0480 $), soit 0,3277 $ sur 1 $, évaluation détaillée par Claude ([EVALUATION-IA.md](EVALUATION-IA.md)), routage ajusté dans `src/server/ai/routing.ts`, prompt du résumé renforcé, protocole d'essai capable d'enregistrer les propositions écartées.

À faire :

1. **L'utilisateur valide définitivement** (ou corrige) les modèles retenus (voir [EVALUATION-IA.md](EVALUATION-IA.md)). Une contre-évaluation à l'aveugle est possible dans `.local/ai-bench/2026-12-15T14-40-05-145Z-run/galerie.html` (fichiers hors Git).
2. Activation de l'assistant dans l'application, sur autorisation explicite : `AI_PROVIDER=claude` et `AI_ALLOW_PAID_CALLS=true` dans `.env` (`AI_ALLOW_PREMIUM` inutile tant qu'aucune fonction n'est confiée à Opus). Ne jamais relever le plafond de 1 $ sans demande.
3. Facultatif : donner au contrôle le titre du poste visé, pour accepter « je recherche un poste de … » dans un résumé adapté.
4. Bilan de la phase 5, puis validation avant la phase 6.

## Décisions validées

- Design « Horizon Liquid Glass » : `design-preview/` est la référence et ne se modifie jamais.
- Un modèle par fonction : Haiku 5.5 (correction, amélioration, adaptation), Sonnet 5.5 (résumé, lettre, questions, retour d’entretien, bilan), aucun Opus (réservé à `AI_ALLOW_PREMIUM=true`) ; routage validé à titre provisoire (voir EVALUATION-IA.md). Aucun changement automatique de modèle.
- Plafond d'essai global de 1 $, coût maximal réservé avant chaque appel, reprises comptées.
- Références visuelles de l'ATS, de l'adaptation, des lettres et des entretiens validées (24 images dans `tests/approved/__screens__/`). Pour les refaire après un changement accepté : `npm run visual:approve` (ou `-- ai.spec`).
- Écran des lettres : « Ton » et « Longueur » sont au-dessus de leurs boutons, ce qui s'écarte de la maquette sur ce point précis.

## Limites connues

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
