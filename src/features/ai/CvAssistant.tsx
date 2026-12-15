'use client';

/* L'assistant du créateur : chaque texte accepté est reporté dans le CV, qui s'enregistre comme d'habitude. */
import { useState, type CSSProperties } from 'react';
import type { Cv } from '@/features/cv/model';
import { useApp } from '@/ui/AppProvider';
import { IconSpan } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { assistCv } from './actions';
import { emptyNotice, rejectedNotice } from './notice';
import { applySuggestion, suggestionLabel } from './apply';
import { SuggestionList, type Choice } from './SuggestionList';
import { TASK_LABELS, type Suggestions } from './types';
import { useAi } from './useAi';

const MODES = ['improve', 'correct', 'summary'] as const;

type Props = { cvId: string; cv: Cv; simulated: boolean; flush: () => Promise<boolean>; onChange: (cv: Cv) => void };

export function CvAssistant({ cvId, cv, simulated, flush, onChange }: Props) {
  const { toast } = useApp();
  const ai = useAi(simulated);
  const [result, setResult] = useState<(Suggestions & { title: string; mode: string }) | null>(null);
  const [choices, setChoices] = useState<Record<string, Choice>>({});

  const ask = (mode: (typeof MODES)[number]) => ai.run(mode, async () => {
    /* L'assistant relit le CV enregistré : la dernière saisie doit y être. */
    if (!(await flush())) return { ok: false, code: 'SAVE', error: 'La dernière modification n’est pas encore enregistrée.' };
    return assistCv(cvId, mode);
  }, (data) => { setChoices({}); setResult({ ...data, title: TASK_LABELS[mode], mode }); });

  return (
    <section className="glass rise" style={{ '--d': '.18s' } as CSSProperties} data-assistant="">
      <div className="card-head"><h3>Assistant</h3><span className="muted small">{simulated ? 'simulation' : 'Claude'}</span></div>
      <div className="stack-v" style={{ gap: 8 }}>
        {MODES.map((mode) => (
          <button key={mode} className="btn btn-ghost btn-sm" type="button" disabled={Boolean(ai.busy)} onClick={() => ask(mode)}>
            <IconSpan name="wand" />{ai.busy === mode ? 'Lecture du CV…' : TASK_LABELS[mode]}
          </button>
        ))}
      </div>
      <p className="error" role="alert">{ai.error}</p>
      {ai.dialog}
      {result && (
        <Modal title={result.title} wide onClose={() => setResult(null)}>
          {simulated && <p className="muted small">Simulation : ces retouches sont mécaniques et ne viennent pas d’un modèle d’IA.</p>}
          {rejectedNotice(result) && <p className="muted small" data-rejected="">{rejectedNotice(result)}</p>}
          {!result.suggestions.length && <p className="muted mt" data-empty="">{emptyNotice(result, result.mode)}</p>}
          <div className="mt">
            <SuggestionList items={result.suggestions} choices={choices} undo={false} label={(s) => suggestionLabel(cv, s)} onChoose={(s, choice) => {
              if (!choice) return;
              if (choice.state === 'accepted') {
                const next = applySuggestion(cv, s, choice.text);
                if (!next) return toast('Ce passage a changé depuis la proposition : relancez l’assistant.');
                onChange(next);
              }
              setChoices({ ...choices, [s.id]: choice });
            }} />
          </div>
        </Modal>
      )}
    </section>
  );
}
