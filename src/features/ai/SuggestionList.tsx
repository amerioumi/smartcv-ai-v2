'use client';

/* Les propositions, une à une : accepter, modifier ou refuser. */
import { useState } from 'react';
import { Icon } from '@/ui/icons';
import type { Suggestion } from './types';

export type Choice = { state: 'accepted' | 'refused'; text: string };

type Props = {
  items: Suggestion[];
  choices: Record<string, Choice>;
  label: (s: Suggestion) => string;
  onChoose: (s: Suggestion, choice: Choice | null) => void;
  /* Une proposition reportée dans le CV ne s'annule pas depuis la liste. */
  undo?: boolean;
};

export function SuggestionList({ items, choices, label, onChoose, undo = true }: Props) {
  const [editing, setEditing] = useState<Record<string, string>>({});
  const close = (id: string) => setEditing((current) => Object.fromEntries(Object.entries(current).filter(([key]) => key !== id)));
  return (
    <div className="stack-v" style={{ gap: 10 }}>
      {items.length > 0 && <p className="muted small" style={{ margin: 0 }}>Avant d’accepter, vérifiez que la formulation dit votre rôle réel, ni plus ni moins.</p>}
      {items.map((s) => {
        const choice = choices[s.id];
        const draft = editing[s.id];
        return (
          <article key={s.id} className={`diff inner ${choice?.state ?? ''}`} data-suggestion={s.id}>
            <div className="row-between">
              <b className="small">{label(s)}</b>
              {choice && <span className={`chip ${choice.state === 'accepted' ? 'good' : ''}`}>{choice.state === 'accepted' ? <><Icon name="check" />Acceptée</> : 'Refusée'}</span>}
            </div>
            {s.before && <del className="mt">{s.before}</del>}
            {draft === undefined ? <ins>{choice?.state === 'accepted' ? choice.text : s.after}</ins> : (
              <label className="field mt">Votre texte<textarea rows={4} value={draft} onChange={(e) => setEditing({ ...editing, [s.id]: e.target.value })} /></label>
            )}
            {s.reason && <p className="muted small" style={{ margin: '0 0 10px' }}>{s.reason}</p>}
            <div className="wrapline">
              {choice ? undo && <button className="btn btn-ghost btn-sm" type="button" onClick={() => onChoose(s, null)}>Annuler</button> : (
                <>
                  <button className="btn btn-primary btn-sm" type="button" disabled={draft !== undefined && !draft.trim()} onClick={() => { onChoose(s, { state: 'accepted', text: draft ?? s.after }); close(s.id); }}><Icon name="check" />Accepter</button>
                  {draft === undefined
                    ? <button className="btn btn-ghost btn-sm" type="button" onClick={() => setEditing({ ...editing, [s.id]: s.after })}>Modifier</button>
                    : <button className="btn btn-ghost btn-sm" type="button" onClick={() => close(s.id)}>Abandonner la modification</button>}
                  <button className="btn btn-ghost btn-sm" type="button" onClick={() => { onChoose(s, { state: 'refused', text: '' }); close(s.id); }}>Refuser</button>
                </>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
