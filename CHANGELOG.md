# Journal des changements

## Quotas d'IA (16 décembre 2026, configuration de production, sans changement de code)

- Limite quotidienne par compte, toutes fonctions d'IA confondues : **6 → 100 appels**, pour tous les comptes existants et futurs. Les limites en dollars par compte passent de 0,10 $/jour et 0,30 $/mois à 0,50 $/jour et 0,65 $/mois, sinon elles bloqueraient bien avant 100 appels. Le plafond global de 0,65 $, le verrou d'une demande à la fois par compte et l'historique des consommations sont inchangés.

## 2.0.1 (préparée le 16 décembre 2026, en attente de validation manuelle)

Corrections, sans changement de design ni retrait de fonction. Détail et preuves : [docs/cloture/VALIDATION-v2.0.1.md](docs/cloture/VALIDATION-v2.0.1.md).

- **Analyse ATS en ligne** : la fonction `/api/analyses` n'embarquait pas le moteur PDF (`playwright-core`) sur Vercel, d'où « Connexion impossible » pour tout fichier. Corrigé dans `next.config.ts`.
- **Correction d'orthographe par l'IA** : les élisions (« d'expérience ») et un numéro de ligne décalé par le modèle faisaient écarter de bonnes corrections. Les contrôles contre les inventions ne sont pas assouplis.
- **Contrôles en ligne** : `npm run vercel:check` teste désormais l'import et l'analyse ATS (16 contrôles).
- **Tests** : +15 tests de non-régression (321 Vitest, 87 parcours, 92 comparaisons visuelles).
- **Documentation** : validation des huit fonctions IA en réel, explication de l'historique des dépenses, essais des rappels.

## 2.0.0 (15 décembre 2026)

Clôture académique des phases 0 à 8 : application complète, déployée sur Vercel Hobby, Neon et Gmail.
