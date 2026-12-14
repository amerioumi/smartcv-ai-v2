/* Ce que partagent le serveur et les écrans. */
export type AiTask = 'improve' | 'correct' | 'summary' | 'adapt' | 'letter' | 'questions' | 'feedback' | 'bilan';

export const TASK_LABELS: Record<AiTask, string> = {
  improve: 'Améliorer les descriptions', correct: 'Corriger l’orthographe', summary: 'Proposer un résumé', adapt: 'Adapter à une offre',
  letter: 'Lettre de motivation', questions: 'Questions d’entretien', feedback: 'Retour sur une réponse', bilan: 'Bilan d’entretien',
};

/* Une proposition sur le CV : la personne l'accepte, la modifie ou la refuse. */
export type Suggestion = {
  id: string;
  target: 'summary' | 'bullet' | 'title' | 'skills';
  experience: number | null;
  line: number | null;
  before: string;
  after: string;
  reason: string;
};
export type Suggestions = { suggestions: Suggestion[]; rejected: number };

export type LetterDraft = { body: string; removed: number };
export type Feedback = { strengths: string[]; improvements: string[]; note: number; suggestion: string };
export type Bilan = { summary: string; strengths: string[]; priorities: string[] };

export type AiMeta = { simulated: boolean; cached: boolean };
export type AiResult<T> = { ok: true; data: T; meta: AiMeta } | { ok: false; error: string; code: string };
