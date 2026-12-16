# Audit final des fonctionnalités

Audit de clôture, 15 décembre 2026, version déployée sur https://smartcv-ai-v2.vercel.app (commit de clôture sur `main`). Aucune fonction ni aucun écran n'a été modifié pendant cet audit.

**Méthode.** Pour chaque fonction : où elle vit dans le code, quelle preuve automatique la couvre, et ce qui a été vérifié **en ligne**. Légende : ✅ vérifié automatiquement et conforme · 🟡 vérifié avec une réserve · ⚪ vérification manuelle à faire (voir [RECETTE-MANUELLE.md](RECETTE-MANUELLE.md)).

## 1. Résumé

| Mesure | Résultat |
|---|---|
| Tests unitaires et d'intégration (Vitest, base PostgreSQL réelle) | **321 / 321** réussis (32 fichiers ; 306 en v2.0.0, 15 ajoutés en v2.0.1) |
| Parcours de navigateur (Playwright, Edge, build de production) | **87 / 87** réussis |
| Comparaisons visuelles aux maquettes (3 formats × 2 thèmes) | **92 / 92** réussies |
| Analyse du code (ESLint) et types (TypeScript) | 0 erreur |
| Contrôles en ligne (`vercel:check`) | tous réussis : santé, HSTS, CSP, anti-encadrement, inscription refusée sans invitation, crons protégés, connexion, export Word, export PDF, import, analyse ATS d’un fichier et d’un CV créé (16 contrôles depuis la v2.0.1) |
| Parcours e-mail réel (inscription, confirmation, réinitialisation) | validé par l'utilisateur sur sa boîte Gmail |
| Appel IA réel en production | v2.0.0 : 1 appel (Haiku 5.5, 0,000472 $). v2.0.1 : les 8 fonctions IA essayées en réel, voir [VALIDATION-v2.0.1.md](VALIDATION-v2.0.1.md) |

## 2. Fonctions et preuves

### Comptes et sécurité d'accès

| Fonction | Code | Preuve | État |
|---|---|---|---|
| Inscription sur invitation | `src/server/auth/invite.ts`, hook de `auth.ts` | `integration/invitation` (3 tests), en ligne : 400 sans code, 200 avec code | ✅ |
| Confirmation par code e-mail | `auth.ts` (emailOTP), `verification-email` | `integration/auth`, e2e `compte`, parcours réel sur Gmail | ✅ |
| Connexion et déconnexion | `src/features/auth` | e2e `parcours`, en ligne | ✅ |
| Mot de passe oublié | `ResetScreen.tsx` | `integration/auth`, parcours réel sur Gmail (ancien mot de passe refusé, nouveau accepté) | ✅ |
| Double authentification (TOTP, codes de secours) | plugin `twoFactor` | e2e `compte` (`tests/support/totp.ts`) | ✅ |
| Limitation des tentatives | table `rate_limit` | `integration/auth` | ✅ |
| Export et suppression du compte (RGPD) | `src/features/account`, `/api/compte/export` | `integration/privacy` (chaque table couverte, suppression en cascade) | ✅ |
| Isolement entre comptes (RLS) | migrations, `withUser` | `integration/database`, `auth`, `cv`, `applications` (un compte ne lit ni n'écrit rien d'un autre) | ✅ |

### CV, documents, exports

| Fonction | Code | Preuve | État |
|---|---|---|---|
| Créateur : rubriques, aperçu A4 en direct, zoom, enregistrement automatique | `src/features/cv` | e2e `cv`, `integration/cv` | ✅ |
| 3 modèles et couleur d'accentuation | `src/features/templates` | e2e `cv`, 92 comparaisons visuelles | ✅ |
| Photo (import, recadrage, masquage, suppression) | `src/server/photo.ts` | e2e `photo` (7 tests), `integration/photo` | ✅ |
| Historique des versions | table `cv_version` | `integration/cv` | ✅ |
| Export Word | `src/server/docx.ts` | `unit/docx`, e2e `cv`, en ligne : 0,5 s | ✅ |
| Export PDF | `src/server/pdf.ts`, `pdf-browser.ts` | e2e `cv`, en ligne : 7 s à froid puis ≈ 1 s | 🟡 premier export lent (démarrage du navigateur) |
| Liste des documents (CV et lettres), renommer, dupliquer, supprimer | `src/features/documents` | e2e `cv`, `parcours` | ✅ |
| Import PDF, Word | `/api/import`, `extract.ts` | `integration/import`, e2e `import`, en ligne : PDF texte 1,3 s | ✅ |
| Import par OCR (PDF numérisé) | tesseract.js | `integration/import`, `serverless-trace`, en ligne : 4,7 s, nom et e-mail reconnus | 🟡 limite 3 pages et 90 s |

### Analyse et IA

| Fonction | Code | Preuve | État |
|---|---|---|---|
| Score ATS (règles, sans IA) | `src/features/ats` | `unit/ats`, `unit/keywords`, `integration/analysis`, e2e `ia` | 🟡 mots-clés limités à un lexique ([ATS.md](../ATS.md)) |
| Adaptation à une offre | `src/features/adaptation` | `integration/ai-documents`, e2e `ia`, recette réelle en phase 5 | ✅ |
| Corriger, améliorer, proposer un résumé | `src/features/ai` | `unit/ai-correct`, `ai-guard`, `integration/ai`, `ai-claude`, e2e `ia` ; en ligne : correction réelle réussie | ✅ |
| Lettres de motivation | `src/features/letters` | `integration/ai-documents`, e2e `ia` | 🟡 texte non filtré pour les adresses, relecture humaine ([SECURITE.md](../SECURITE.md)) |
| Préparation d'entretien (questions, retour, bilan) | `src/features/interview` | `integration/ai-documents`, e2e `ia` | ✅ |
| Routage Haiku / Sonnet | `src/server/ai/routing.ts` | `unit/ai-routing` | ✅ |
| Plafonds (global 0,65 $, par compte, par jour) et simulation | `src/server/ai` | `unit/security-ai`, `integration/ai-claude` (30 demandes parallèles : au plus 2 envoyées ; même demande ×10 : 1 appel) | ✅ |
| Gardes contre les inventions (chiffres, adresses, balises) | `src/server/ai` | `unit/ai-guard`, `security-ai` | 🟡 repose sur des familles de mots ([IA.md](../IA.md)) |

### Candidatures

| Fonction | Code | Preuve | État |
|---|---|---|---|
| Kanban (à préparer, envoyée, entretien, offre reçue, refusée), glisser-déposer ou boutons | `src/features/applications` | e2e `candidatures`, `integration/applications` | ✅ |
| Historique et statistiques (taux de réponse) | idem | `unit/applications`, e2e `candidatures` | ✅ |
| Rappels (relance, entretien) à l'écran | `notices.ts` | `unit/notices` | ✅ |
| Rappels par e-mail, consentement, désabonnement signé | `src/server/reminders.ts`, `/api/cron/rappels` | `integration/reminders`, en ligne : cron protégé | 🟡 envoi réel planifié non observé sur plusieurs jours |
| Tableau de bord (score, progression, récents, prochain entretien) | `src/features/dashboard` | e2e `ecrans`, visuel | ✅ |

### Transverse

| Fonction | Preuve | État |
|---|---|---|
| Design Horizon Liquid Glass, clair et sombre, 3 formats | 92 comparaisons visuelles, `design-preview/` intact (empreintes `docs/maquettes-SHA256.txt`) | ✅ |
| Accessibilité WCAG 2.2 AA | e2e `accessibilite` (axe-core, 0 violation), `clavier` (parcours complet au clavier), reflux à 320 px | ✅ |
| En-têtes de sécurité (CSP à nonce, HSTS, COOP/CORP…) | e2e `socle`, en ligne | ✅ |
| Pages légales, cookies, hors-ligne, maintenance, accès refusé | e2e `ecrans` | ✅ |
| Page Tarifs | affichage seulement, **aucun paiement** (projet académique) | 🟡 volontaire |

## 3. Écarts connus et décisions

1. **Premier export PDF en ligne lent (≈ 7 s)** : le navigateur allégé démarre à froid. Constaté, accepté ; ensuite ≈ 1 s.
2. **Veille de la base (Neon) et des fonctions** : la première requête après une pause réveille la base (≈ 0,3 s mesuré).
3. **Rappels par e-mail quotidiens** et non plus à l'heure près : limite de Vercel Hobby (une exécution par jour).
4. **Le compte professeur et le compte personnel partagent les mêmes limites d'IA** (100 appels par jour et par compte depuis le 16 décembre 2026 ; 6 auparavant), et le plafond global (0,65 $) est partagé.
5. **Docker et les fichiers `deploy/`** : fournis mais jamais exécutés (Docker absent). Hors du chemin de déploiement retenu.
6. **Aucun test sur appareil mobile physique** : le mobile est vérifié en émulation (390 px, tactile). Voir la recette manuelle.

## 4. Conclusion

Toutes les fonctions prévues sont présentes, testées automatiquement et, pour les parcours critiques, vérifiées en ligne. Les réserves ci-dessus sont documentées et acceptées pour un projet académique.
