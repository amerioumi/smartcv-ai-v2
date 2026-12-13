# SmartCV AI

Application de création et d'optimisation de CV. Voir `docs/ARCHITECTURE.md` et `docs/DECISIONS.md`.

## Prérequis
- Node 24 ou plus récent, Microsoft Edge (tests).
- PostgreSQL 18 portable dans `.local/pgsql/` : extraire `bin`, `lib` et `share` de l'archive officielle
  `postgresql-18.7-4-windows-x64-binaries.zip` (get.enterprisedb.com). Aucune installation système.

## Démarrer
```
npm ci
npm run db:init      # crée .env (mots de passe aléatoires) et la base
npm run db:start
npm run db:setup     # rôles et bases
npm run db:migrate   # tables (développement et test)
npm run dev
```
`npm run db:stop` arrête la base.

Pour essayer la version construite : `npm run build` puis `npm run start`, et ouvrir http://localhost:3000.
La page http://localhost:3000/ecrans liste tous les écrans. Les e-mails (codes de vérification) arrivent sur
http://localhost:3000/dev/boite-mail. Créez votre compte sur http://localhost:3000/inscription.

## Vérifier
| Commande | Rôle |
|---|---|
| `npm run check` | Maquettes intactes, analyse, types, tests, construction, parcours (base démarrée) |
| `npm run visual:reference` | Capture les 15 maquettes validées (3 tailles, 2 thèmes) |
| `npm run visual:stability` | Recompare les maquettes à leurs captures |
| `npm run visual:check` | Compare l'application aux maquettes |

Les captures ne sont pas enregistrées dans Git : elles se régénèrent depuis l'étiquette `maquettes-validees-v1`.
`design-preview/` est la référence validée : **ne pas la modifier**.
