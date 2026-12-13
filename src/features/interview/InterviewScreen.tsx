'use client';

import { useEffect, useState, type CSSProperties } from 'react';
import { Icon, IconSpan } from '@/ui/icons';
import { Ring } from '@/ui/Ring';
import { AppHeader, AppShell } from '@/ui/shells';
import { BANK, feedback, formatTime, MIN_ANSWER, type Feedback, type Kind } from './coach';

type Answer = { text: string; done?: Feedback[] };

export function InterviewScreen() {
  const [kind, setKind] = useState<Kind>('rh');
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, Answer>>({});
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);

  const questions = BANK[kind];
  const key = kind + index;
  const current = answers[key];
  const answered = questions.filter((_, i) => answers[kind + i]?.done).length;

  const go = (next: number) => { setIndex(next); setSeconds(0); setRunning(false); setError(''); };

  function review() {
    const text = current?.text ?? '';
    if (text.trim().length < MIN_ANSWER) return setError('Écrivez au moins une phrase complète.');
    setError('');
    setRunning(false);
    setAnswers({ ...answers, [key]: { text, done: feedback(text) } });
  }

  return (
    <AppShell page="entretiens">
      <AppHeader title="Préparation aux entretiens" sub="Entraînement simulé · Product Designer senior, Studio Lumen">
        <button className="btn btn-ghost btn-sm" type="button" onClick={() => { setAnswers({}); go(0); }}><IconSpan name="arrow" />Recommencer</button>
      </AppHeader>
      <div className="bento">
        <div className="stack-v c3">
          <section className="tile glass rise">
            <div className="card-head"><h3>Session</h3></div>
            <div className="form">
              <label className="field">Type d’entretien
                <select value={kind} onChange={(e) => { setKind(e.target.value as Kind); go(0); }}><option value="rh">Recruteur</option><option value="metier">Métier</option></select>
              </label>
            </div>
            <div className="mt" style={{ display: 'flex', justifyContent: 'center' }}>
              <Ring value={Math.round((100 * answered) / questions.length)} size={130} stroke={11} label="répondues" suffix=" %" />
            </div>
          </section>
          <section className="tile glass rise" style={{ '--d': '.06s', padding: 10 } as CSSProperties}>
            <ul className="list qlist">
              {questions.map((q, i) => (
                <li key={q}>
                  <button className="row" type="button" aria-current={i === index} onClick={() => go(i)}>
                    <span className="num-dot">{answers[kind + i]?.done ? '✓' : i + 1}</span><span className="small">{q}</span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        </div>
        <section className="tile glass rise c6 self-start" style={{ '--d': '.1s' } as CSSProperties}>
          <div className="row-between"><span className="chip">Question {index + 1} sur {questions.length}</span><span className="chip num" aria-label="Temps de réponse">{formatTime(seconds)}</span></div>
          <p className="question">{questions[index]}</p>
          <label className="field">Votre réponse
            <textarea
              rows={9}
              placeholder="Décrivez la situation, ce que vous avez fait, puis le résultat."
              value={current?.text ?? ''}
              onChange={(e) => { setAnswers({ ...answers, [key]: { text: e.target.value } }); setRunning(true); }}
            />
          </label>
          <p className="error" role="alert">{error}</p>
          <div className="row-between">
            <div className="wrapline"><button className="btn btn-ghost" type="button" onClick={() => go((index + 1) % questions.length)}>Question suivante</button></div>
            <button className="btn btn-primary" type="button" onClick={review}><IconSpan name="wand" />Obtenir un retour</button>
          </div>
        </section>
        <section className="tile glass rise c3 self-start" style={{ '--d': '.14s' } as CSSProperties}>
          <div className="card-head"><h3>Retour du coach IA</h3></div>
          <div>
            {current?.done ? (
              <>
                <p className="small muted">{current.done.filter((f) => f[0]).length} critère(s) sur 4 · analyse simulée</p>
                <div className="stack-v mt" style={{ gap: 8 }}>
                  {current.done.map(([ok, label, text]) => (
                    <div key={label} className="well"><span className={`chip ${ok ? 'good' : 'warn'}`}><Icon name={ok ? 'check' : 'alert'} />{label}</span><p className="small muted mt">{text}</p></div>
                  ))}
                </div>
              </>
            ) : (
              <p className="muted small">Rédigez votre réponse, puis demandez un retour : longueur, résultat chiffré, rôle et conclusion sont examinés.</p>
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
