# État d'avancement

Mis à jour le 15 décembre 2026 (essai comparatif réalisé). Ce document permet de reprendre le travail sans l'historique des conversations.

## Où en est le projet

| Phase | État |
|---|---|
| 0 à 4 (socle, comptes, CV, documents, import et analyse ATS) | Validées, consolidées (étiquettes `phase-N` et `phase-N-consolidee`) |
| 5 : assistant d'IA | Réalisée et validée **en simulation**. Optimisation avant activation faite (un modèle par fonction, plafond d'essai, contrôle renforcé, protocole comparatif). **Essai comparatif réel fait le 15 décembre 2026** : 30 appels, 0,2797 $ dépensés sur le plafond de 1 $ (reste 0,7203 $). L'application est restée en simulation (`AI_PROVIDER=mock`). Attente de la notation à l'aveugle de l'utilisateur |
| 6 | **Non commencée.** Attend la validation de l'utilisateur |

## Prochaines étapes, dans l'ordre

Étapes 1 à 4 : **faites** (clé vérifiée, trois modèles disponibles, essai de 30 appels). Reste à partir de l'étape 5. La galerie à l'aveugle est dans `.local/ai-bench/2026-12-15T14-40-05-145Z-run/galerie.html`, avec rapport.md, cle.json et resultats.json (hors Git).

Étapes 1 à 4 : **faites** (clé vérifiée, trois modèles disponibles, essai de 30 appels). Reste à partir de l'étape 5 : galerie à l'aveugle dans `.local/ai-bench/2026-12-15T14-40-05-145Z-run/galerie.html` (rapport.md, cle.json, resultats.json dans le même dossier ; ces fichiers ne sont pas dans Git).

1. L'utilisateur crée son compte Anthropic, achète des crédits (5 $ minimum), fixe une limite de dépense et ajoute `ANTHROPIC_API_KEY=…` dans `.env`. Il laisse `AI_PROVIDER=mock`.
2. Il confirme explicitement. **Avant cette confirmation : aucun appel, y compris la vérification de la clé.**
3. Vérification de la clé et des identifiants de modèles : `npm run ai:compare -- check` (liste des modèles, aucune génération).
4. Essai comparatif, facturé : `AI_PROVIDER=claude AI_ALLOW_PAID_CALLS=true npm run ai:compare -- run --confirm`. Coût attendu 0,71 $ sur le plafond de 1 $ (voir [PROTOCOLE-IA.md](PROTOCOLE-IA.md)). Les variables ne sont posées que pour cette commande : l'application reste en simulation.
5. L'utilisateur note les réponses à l'aveugle (`.local/ai-bench/<date>/notation.md`, clé dans `cle.json`). On applique la règle de décision du protocole, on ajuste `routing.ts` si besoin, et on documente le résultat.
6. Activation de l'assistant dans l'application, sur autorisation explicite : `AI_PROVIDER=claude` et `AI_ALLOW_PAID_CALLS=true` dans `.env`. Le plafond d'essai (1 $) sera alors presque consommé : ne le relever que sur demande.
7. Bilan de la phase 5, puis validation avant la phase 6.

## Décisions validées

- Design « Horizon Liquid Glass » : `design-preview/` est la référence et ne se modifie jamais.
- Un modèle par fonction : Haiku 5.5 (orthographe, questions), Sonnet 5.5 (le reste), Opus 5.5 seulement avec `AI_ALLOW_PREMIUM=true`. Aucun changement automatique de modèle.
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
