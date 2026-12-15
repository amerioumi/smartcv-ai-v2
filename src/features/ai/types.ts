/* Ce que partagent le serveur et les écrans. */
export type AiTask = 'improve' | 'correct' | 'summary' | 'adapt' | 'letter' | 'questions' | 'feedback' | 'bilan';

export const TASK_LABELS: Record<AiTask, string> = {
  improve: 'Améliorer les descriptions', correct: 'Corriger l’orthographe', summary: 'Proposer un résumé', adapt: 'Adapter à une offre',
  letter: 'Lettre de motivation', questions: 'Questions d’entretien', feedback: 'Retour sur une réponse', bilan: 'Bilan d’entretien',
};

/* Les champs du CV qu'une proposition peut viser. Pour les cibles « indexées », `experience` donne le rang :
   de l'expérience (réalisation, intitulé, période), de la formation (degré, période) ou de la rubrique libre. */
export const TARGETS = ['summary', 'title', 'skills', 'bullet', 'role', 'period', 'degree', 'eduPeriod', 'languages', 'certifications', 'extraTitle', 'extraText'] as const;
export type Target = (typeof TARGETS)[number];
/* Champs que seule la correction d'orthographe peut toucher : les reformuler n'aurait aucun sens. */
export const SPELLING_ONLY: readonly Target[] = ['role', 'period', 'degree', 'eduPeriod', 'languages', 'certifications', 'extraTitle', 'extraText'];
export const INDEXED: readonly Target[] = ['bullet', 'role', 'period', 'degree', 'eduPeriod', 'extraTitle', 'extraText'];

/* Une proposition sur le CV : la personne l'accepte, la modifie ou la refuse. */
export type Suggestion = {
  id: string;
  target: Target;
  experience: number | null;
  line: number | null;
  before: string;
  after: string;
  reason: string;
};
/* `why` : ce qu'on reproche aux propositions écartées. « fact » : une information absente du CV ; « rewrite » : plus que
   l'orthographe ; « other » : le reste (coordonnée masquée, champ non autorisé). */
export type Rejection = 'fact' | 'rewrite' | 'other';
export type Suggestions = { suggestions: Suggestion[]; rejected: number; why: Rejection[] };

export type LetterDraft = { body: string; removed: number };
export type Feedback = { strengths: string[]; improvements: string[]; note: number; suggestion: string };
export type Bilan = { summary: string; strengths: string[]; priorities: string[] };

export type AiMeta = { simulated: boolean; cached: boolean };
export type AiResult<T> = { ok: true; data: T; meta: AiMeta } | { ok: false; error: string; code: string };
