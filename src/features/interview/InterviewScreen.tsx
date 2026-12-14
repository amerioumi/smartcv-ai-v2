'use client';

/* Entraînement écrit : des questions adaptées au poste, un retour par réponse, un bilan, et l'historique. */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState, type CSSProperties, type FormEvent } from 'react';
import { MAX_ANSWER, MIN_ANSWER } from '@/features/ai/limits';
import { useAi } from '@/features/ai/useAi';
import type { CvDoc } from '@/features/cv/store';
import { EmptyState } from '@/features/states/EmptyState';
import { useApp } from '@/ui/AppProvider';
import { Icon, IconSpan } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { Ring } from '@/ui/Ring';
import { AppHeader, AppShell } from '@/ui/shells';
import { answerQuestion, removeInterview, reviewInterview, startInterview } from './actions';
import { formatTime, type Kind } from './coach';
import type { Interview } from './store';

const KINDS: Record<Kind, string> = { rh: 'Recruteur', metier: 'Métier' };
const day = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' });

export function InterviewScreen({ docs, history, simulated }: { docs: CvDoc[]; history: Interview[]; simulated: boolean }) {
  const router = useRouter();
  const { toast } = useApp();
  const ai = useAi(simulated);
  const [current, setCurrent] = useState<Interview | null>(null);
  const [index, setIndex] = useState(0);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [seconds, setSeconds] = useState(0);
  const [running, setRunning] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [cvId, setCvId] = useState(docs[0]?.id ?? '');
  const [role, setRole] = useState(docs[0]?.content.title ?? '');
  const [company, setCompany] = useState('');
  const [kind, setKind] = useState<Kind>('rh');
  const [offer, setOffer] = useState('');

  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [running]);

  const turns = current?.turns ?? [];
  const turn = turns[index];
  const key = `${current?.id}:${index}`;
  const answer = drafts[key] ?? turn?.answer ?? '';
  const answered = turns.filter((t) => t.feedback).length;

  const go = (next: number) => { setIndex(next); setSeconds(0); setRunning(false); ai.setError(''); };
  const show = (interview: Interview | null) => { setCurrent(interview); go(0); };
  const keep = (interview: Interview) => { setCurrent(interview); router.refresh(); };

  function start(e: FormEvent) {
    e.preventDefault();
    if (!role.trim()) return ai.setError('Indiquez le poste visé.');
    void ai.run('questions', () => startInterview({ cvId, role, company, kind, offer }), (data) => { show(data); router.refresh(); });
  }

  function review() {
    if (answer.trim().length < MIN_ANSWER) return ai.setError('Écrivez au moins une phrase complète.');
    setRunning(false);
    void ai.run('feedback', () => answerQuestion(current!.id, index, answer), keep);
  }

  async function remove() {
    setDeleting(false);
    const reply = await removeInterview(current!.id);
    if (!reply.ok) return toast(reply.error);
    show(null);
    router.refresh();
    toast('Entretien supprimé.');
  }

  return (
    <AppShell page="entretiens">
      <AppHeader title="Préparation aux entretiens" sub={current ? `${current.role}${current.company ? `, ${current.company}` : ''} · ${KINDS[current.kind]}` : 'Entraînez-vous à l’écrit, à votre rythme'}>
        {current && <button className="btn btn-ghost btn-sm" type="button" onClick={() => show(null)}><IconSpan name="arrow" />Nouvel entretien</button>}
      </AppHeader>
      <div className="bento">
        <div className="stack-v c3">
          <section className="tile glass rise">
            <div className="card-head"><h3>Session</h3></div>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <Ring key={`${current?.id}:${answered}`} value={turns.length ? Math.round((100 * answered) / turns.length) : 0} size={130} stroke={11} label="répondues" suffix=" %" />
            </div>
          </section>
          {current && (
            <section className="tile glass rise" style={{ '--d': '.06s', padding: 10 } as CSSProperties}>
              <ul className="list qlist" aria-label="Questions">
                {turns.map((t, i) => (
                  <li key={t.question}>
                    <button className="row" type="button" aria-current={i === index} onClick={() => go(i)}>
                      <span className="num-dot">{t.feedback ? '✓' : i + 1}</span><span className="small">{t.question}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {history.length > 0 && (
            <section className="tile glass rise" style={{ '--d': '.08s', padding: 10 } as CSSProperties}>
              <ul className="list qlist" aria-label="Entretiens enregistrés">
                {history.map((h) => (
                  <li key={h.id}>
                    <button className="row" type="button" aria-current={h.id === current?.id} onClick={() => show(h)}>
                      <span className="small">{day(h.createdAt)} · {h.role}{h.company ? `, ${h.company}` : ''}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
        {!current ? (
          <section className="tile glass rise c9 self-start" style={{ '--d': '.1s' } as CSSProperties}>
            <div className="card-head"><h3>Préparer un entretien</h3><span className="muted small">{simulated ? 'assistant en simulation' : 'avec Claude'}</span></div>
            {!docs.length ? (
              <EmptyState icon="file" title="Aucun CV pour l’instant" text="Les questions s’appuient sur un de vos CV."><Link className="btn btn-primary btn-sm" href="/createur">Créer un CV</Link></EmptyState>
            ) : (
              <form className="form" onSubmit={start}>
                <label className="field">CV de départ<select value={cvId} onChange={(e) => setCvId(e.target.value)}>{docs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
                <label className="field">Poste visé<input value={role} maxLength={100} onChange={(e) => setRole(e.target.value)} /></label>
                <label className="field">Entreprise (facultatif)<input value={company} maxLength={100} onChange={(e) => setCompany(e.target.value)} /></label>
                <label className="field">Type d’entretien<select value={kind} onChange={(e) => setKind(e.target.value as Kind)}><option value="rh">Recruteur</option><option value="metier">Métier</option></select></label>
                <label className="field">Texte de l’annonce (facultatif)<textarea rows={4} maxLength={8000} value={offer} onChange={(e) => setOffer(e.target.value)} /></label>
                <p className="error" role="alert">{ai.error}</p>
                <button className="btn btn-primary" type="submit" disabled={Boolean(ai.busy)}><IconSpan name="wand" />{ai.busy ? 'Préparation…' : 'Préparer mes questions'}</button>
              </form>
            )}
          </section>
        ) : (
          <>
            <section className="tile glass rise c6 self-start" style={{ '--d': '.1s' } as CSSProperties}>
              <div className="row-between"><span className="chip">Question {index + 1} sur {turns.length}</span><span className="chip num" aria-label="Temps de réponse">{formatTime(seconds)}</span></div>
              <p className="question">{turn?.question}</p>
              <label className="field">Votre réponse
                <textarea rows={9} maxLength={MAX_ANSWER} placeholder="Décrivez la situation, ce que vous avez fait, puis le résultat." value={answer}
                  onChange={(e) => { setDrafts({ ...drafts, [key]: e.target.value }); setRunning(true); }} />
              </label>
              <p className="error" role="alert">{ai.error}</p>
              <div className="row-between">
                <div className="wrapline"><button className="btn btn-ghost" type="button" onClick={() => go((index + 1) % turns.length)}>Question suivante</button></div>
                <button className="btn btn-primary" type="button" disabled={Boolean(ai.busy)} onClick={review}><IconSpan name="wand" />{ai.busy === 'feedback' ? 'Lecture…' : 'Obtenir un retour'}</button>
              </div>
            </section>
            <div className="stack-v c3 self-start">
              <section className="tile glass rise" style={{ '--d': '.14s' } as CSSProperties}>
                <div className="card-head"><h3>Retour</h3><span className="muted small">{simulated ? 'simulation' : 'Claude'}</span></div>
                <div data-feedback="">
                  {turn?.feedback ? (
                    <div className="stack-v" style={{ gap: 8 }}>
                      <p className="small muted">Note : {turn.feedback.note} sur 5</p>
                      {turn.feedback.strengths.map((s) => (<div key={s} className="well"><span className="chip good"><Icon name="check" />Réussi</span><p className="small muted mt">{s}</p></div>))}
                      {turn.feedback.improvements.map((s) => (<div key={s} className="well"><span className="chip warn"><Icon name="alert" />À améliorer</span><p className="small muted mt">{s}</p></div>))}
                      {turn.feedback.suggestion && <div className="well"><b className="small">Piste de reformulation</b><p className="small muted mt">{turn.feedback.suggestion}</p></div>}
                    </div>
                  ) : (
                    <p className="muted small">Rédigez votre réponse, puis demandez un retour.</p>
                  )}
                </div>
              </section>
              <section className="tile glass rise" style={{ '--d': '.18s' } as CSSProperties}>
                <div className="card-head"><h3>Bilan</h3></div>
                <div data-report="">
                  {current.report ? (
                    <div className="stack-v" style={{ gap: 8 }}>
                      <p className="small">{current.report.summary}</p>
                      {current.report.strengths.length > 0 && <div className="well"><b className="small">Points forts</b>{current.report.strengths.map((s) => <p key={s} className="small muted mt">{s}</p>)}</div>}
                      {current.report.priorities.length > 0 && <div className="well"><b className="small">Priorités</b>{current.report.priorities.map((s) => <p key={s} className="small muted mt">{s}</p>)}</div>}
                    </div>
                  ) : (
                    <>
                      <p className="muted small">{answered ? 'Le bilan porte sur les réponses qui ont reçu un retour.' : 'Disponible après votre premier retour.'}</p>
                      <button className="btn btn-ghost btn-sm mt" type="button" disabled={!answered || Boolean(ai.busy)} onClick={() => void ai.run('bilan', () => reviewInterview(current.id), keep)}>{ai.busy === 'bilan' ? 'Rédaction…' : 'Faire le bilan'}</button>
                    </>
                  )}
                </div>
                <button className="btn btn-ghost btn-sm mt" type="button" onClick={() => setDeleting(true)}>Supprimer l’entretien</button>
              </section>
            </div>
          </>
        )}
      </div>
      {ai.dialog}
      {deleting && (
        <Modal title="Supprimer l’entretien ?" onClose={() => setDeleting(false)}>
          <p className="muted">Les réponses et le bilan seront effacés définitivement.</p>
          <div className="wrapline mt"><button className="btn btn-primary" type="button" onClick={remove}>Supprimer</button><button className="btn btn-ghost" type="button" onClick={() => setDeleting(false)}>Annuler</button></div>
        </Modal>
      )}
    </AppShell>
  );
}
