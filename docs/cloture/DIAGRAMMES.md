# Diagrammes : architecture, base de données et flux

Les diagrammes sont écrits en [Mermaid](https://mermaid.js.org/) : GitHub, VS Code (extension « Markdown Preview Mermaid Support ») et la plupart des visionneuses Markdown les affichent. Ils décrivent le système réellement déployé (voir [TECHNIQUE.md](../TECHNIQUE.md)).

## 1. Architecture de déploiement (production gratuite)

```mermaid
flowchart LR
  U[Navigateur<br/>ordinateur ou mobile] -->|HTTPS| V

  subgraph V[Vercel Hobby, région Francfort fra1]
    P[proxy.ts<br/>en-têtes, CSP à nonce, accès]
    N[Next.js 16<br/>pages React 19 + actions serveur]
    A[Routes API<br/>auth, import, exports PDF/Word, cron, santé]
    C[Chromium allégé<br/>rendu PDF]
    O[tesseract.js<br/>OCR français]
    P --> N
    P --> A
    A --> C
    A --> O
  end

  A -->|pg, TLS verify-full<br/>pooleur Neon| D[(Neon PostgreSQL 17<br/>Francfort, RLS forcée)]
  N --> D
  A -->|SMTP TLS 465| G[Gmail<br/>mot de passe d'application]
  N -->|HTTPS, clé en variable sensible<br/>plafond 0,65 $| AN[API Anthropic<br/>Haiku 5.5 / Sonnet 5.5]
  CR[Vercel Cron<br/>06:00 rappels, 03:30 purge] -->|GET + jeton| A
```

## 2. Couches applicatives

```mermaid
flowchart TB
  subgraph UI[Interface : src/features et src/app]
    S1[Écrans et composants React<br/>design Horizon Liquid Glass]
  end
  subgraph ACT[Actions serveur et routes API]
    S2[Validation zod<br/>limite de débit, contrôle de session]
  end
  subgraph DOM[Domaine : src/features/*/model, notices, ats...]
    S3[Règles pures et testées<br/>score ATS, avis, quotas]
  end
  subgraph SRV[Services : src/server]
    S4[db withUser / RLS]
    S5[ai : routage, budget, gardes]
    S6[pdf, docx, extract, photo]
    S7[email, auth, audit, log]
  end
  UI --> ACT --> DOM
  ACT --> SRV
  DOM --> SRV
  SRV --> PG[(PostgreSQL)]
```

## 3. Base de données

Toutes les tables personnelles portent `user_id` référencé en cascade vers `user` : supprimer le compte supprime tout. La sécurité par ligne (RLS, **forcée**) isole les comptes : chaque requête passe par `withUser(userId, …)`.

```mermaid
erDiagram
  user ||--o{ session : possède
  user ||--o{ account : possède
  user ||--o| two_factor : "double authentification"
  user ||--o| profile : préférences
  user ||--o{ consent : consentements
  user ||--o{ cv : crée
  user ||--o{ letter : écrit
  user ||--o{ interview : prépare
  user ||--o{ application : suit
  user ||--o{ analysis : analyse
  user ||--o{ ai_usage : consomme
  user ||--o{ reminder_sent : reçoit
  user ||--o| reminder_subscriber : abonne
  user ||--o{ audit_log : "journalisé (anonymisé à la suppression)"
  cv ||--o| cv_photo : photo
  cv ||--o{ cv_version : versions
  cv ||--o{ analysis : "analysé (cascade)"
  cv |o--o{ letter : "adaptée à (SET NULL)"
  cv |o--o{ application : "envoyé avec (SET NULL)"
  letter |o--o{ application : "jointe (SET NULL)"
  application ||--o{ application_event : historique
  application ||--o{ reminder_sent : rappels
  user {
    text id PK
    text email
    bool email_verified
  }
  cv {
    uuid id PK
    text name
    text model
    text accent
    jsonb content
  }
  application {
    uuid id PK
    text company
    text role
    text status
    date follow_up_on
    timestamptz interview_at
  }
  ai_usage {
    bigint id PK
    text task
    text provider
    text model
    int input_tokens
    int output_tokens
    bigint cost_micro
  }
```

Tables sans lien avec un compte : `verification` (codes à usage unique hachés), `rate_limit`, `ai_budget` (dépense cumulée, sans donnée personnelle). Au total : 21 tables, dont 13 à RLS forcée.

## 4. Inscription, confirmation et connexion

```mermaid
sequenceDiagram
  actor E as Utilisateur
  participant W as Site Vercel
  participant D as Neon
  participant M as Gmail (SMTP)
  E->>W: Inscription (nom, e-mail, mot de passe, code d'invitation)
  W->>W: Code d'invitation valide ? (comparaison à temps constant)
  W->>D: Crée le compte (non confirmé), stocke le code à 6 chiffres haché
  W->>M: E-mail « Votre code de confirmation »
  M-->>E: Code (valable 10 min, 3 essais)
  E->>W: Saisit le code
  W->>D: Compte confirmé, session créée
  W-->>E: Cookie HttpOnly + Secure, tableau de bord
  Note over E,W: Ensuite : connexion e-mail + mot de passe,<br/>et code de l'application d'authentification si la double authentification est activée
```

## 5. Mot de passe oublié

```mermaid
sequenceDiagram
  actor E as Utilisateur
  participant W as Site
  participant M as Gmail
  E->>W: Saisit son adresse
  W-->>E: « Si un compte existe, un e-mail est envoyé » (réponse identique dans tous les cas)
  alt le compte existe
    W->>M: Code de réinitialisation
    M-->>E: Code à 6 chiffres
    E->>W: Code + nouveau mot de passe
    W->>W: Vérifie le code haché (3 essais, 10 min)
    W-->>E: Mot de passe changé, anciennes sessions révoquées
  else aucun compte
    W-->>W: Rien n'est envoyé
  end
```

## 6. Export d'un CV en PDF

```mermaid
sequenceDiagram
  actor E as Utilisateur
  participant R as /api/cv/[id]/pdf
  participant C as Chromium allégé
  participant P as Page /impression (même application)
  E->>R: Clic « Exporter » (cookie de session)
  R->>R: Contrôles : session, limite de débit, 2 exports simultanés au plus
  R->>C: Lance le navigateur (téléchargé une fois depuis GitHub, mis en cache)
  C->>P: Ouvre la page d'impression avec le cookie de l'utilisateur
  P-->>C: CV rendu au format A4
  C-->>R: PDF
  R-->>E: Fichier PDF (≈ 1 s une fois chaud, 7 s à froid)
```

## 7. Appel à l'IA et maîtrise de la dépense

```mermaid
flowchart TD
  A[Clic sur une fonction de l'assistant] --> B{Accord de traitement<br/>donné par l'utilisateur ?}
  B -- non --> B1[Fenêtre « Autoriser l'assistant »]
  B -- oui --> C{Mode réel autorisé ?<br/>AI_PROVIDER=claude et AI_ALLOW_PAID_CALLS=true}
  C -- non --> S[Simulateur local, 0 $]
  C -- oui --> D[Verrou par compte]
  D --> E{Quotas : 100 appels/jour,<br/>0,50 $/jour, 0,65 $/mois par compte ?<br/>Plafond global 0,65 $ ?}
  E -- dépassé --> X[Refus clair, aucun appel]
  E -- ok --> F{Même demande déjà faite ?}
  F -- oui --> G[Réponse en cache, 0 $]
  F -- non --> H[Réserve le coût maximal<br/>puis appelle le modèle<br/>Haiku 5.5 ou Sonnet 5.5 selon la fonction]
  H --> I[Gardes sur la réponse :<br/>format, inventions, chiffres gonflés, adresses ou balises ajoutées]
  I -- refusée --> X2[Proposition écartée, expliquée]
  I -- valide --> J[Propositions à accepter ou refuser une à une]
  H --> K[Coût réel enregistré : ai_usage et ai_budget]
```

## 8. Import d'un CV (PDF, Word) et analyse ATS

```mermaid
flowchart LR
  F[Fichier PDF ou Word déposé] --> V[Contrôle : type, taille, origine]
  V --> T{Format}
  T -- PDF avec texte --> U[unpdf : texte]
  T -- Word --> W[Lecture du .docx]
  T -- PDF numérisé --> O[OCR tesseract.js<br/>français, 3 pages, 90 s au plus]
  U --> R[Reconnaissance des rubriques]
  W --> R
  O --> R
  R --> B[Brouillon de CV à relire]
  B --> Y[Analyse ATS par règles :<br/>coordonnées, contenu, compétences, chiffres, mots-clés]
  Y --> Z[Score sur 100 et recommandations<br/>aucun coût IA]
```

## 9. Rappels de candidatures (tâches planifiées)

```mermaid
sequenceDiagram
  participant V as Vercel Cron (06:00 UTC)
  participant R as /api/cron/rappels?mode=quotidien
  participant D as Neon
  participant M as Gmail
  V->>R: GET avec le jeton CRON_SECRET
  R->>R: Jeton absent : 404, faux : 401
  R->>D: Candidatures à relancer, entretiens du lendemain et du jour (abonnés consentants)
  R->>D: Marque chaque rappel envoyé (idempotent)
  R->>M: Au plus 10 e-mails par compte et par jour
  Note over R,M: Chaque e-mail contient un lien de désabonnement signé (HMAC)
```
