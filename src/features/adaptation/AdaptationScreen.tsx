'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { Icon, IconSpan } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { Ring } from '@/ui/Ring';
import { AppHeader, AppShell } from '@/ui/shells';
import { analyse, CHANGES, matchScore, MIN_OFFER } from './analyse';

const EXAMPLE = `Studio Lumen recherche un ou une Product Designer senior.
Vous mènerez la recherche utilisateur et les tests utilisateurs, ferez évoluer notre design system et veillerez à l’accessibilité de nos interfaces. Maîtrise de Figma et du prototypage attendue.`;

type State = 'accepted' | 'refused' | undefined;

export function AdaptationScreen() {
  const [result, setResult] = useState(() => analyse(EXAMPLE));
  const [states, setStates] = useState<State[]>([]);
  const [loading, setLoading] = useState(false);
  const [full, setFull] = useState(false);
  const [error, setError] = useState('');
  const [saved, setSaved] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  useEffect(() => {
    if (!loading) return;
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => setFull(true)));
    return () => cancelAnimationFrame(frame);
  }, [loading]);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const offer = String(new FormData(e.currentTarget).get('offer')).trim();
    if (offer.length < MIN_OFFER) return setError(`Collez une annonce plus complète (${MIN_OFFER} caractères minimum).`);
    setError('');
    setFull(false);
    setLoading(true);
    timer.current = setTimeout(() => { setResult(analyse(offer)); setStates([]); setLoading(false); }, 800);
  }

  const accepted = states.flatMap((s, i) => (s === 'accepted' ? [i] : []));
  const covered = new Set(accepted.flatMap((i) => CHANGES[i]!.terms));
  const set = (i: number, state: State) => setStates((current) => { const next = [...current]; next[i] = state; return next; });

  return (
    <AppShell page="adaptation">
      <AppHeader title="Adapter le CV à une offre" sub="Vous validez chaque changement">
        <Link className="btn btn-ghost btn-sm" href="/lettres"><IconSpan name="mail" />Écrire la lettre</Link>
      </AppHeader>
      <div className="bento">
        <section className="tile glass rise c5 self-start">
          <div className="card-head"><h3>L’offre visée</h3><span className="chip">exemple fictif</span></div>
          <form className="form" onSubmit={submit}>
            <label className="field">CV de départ<select><option>CV — Designer produit senior</option><option>CV — version anglaise</option></select></label>
            <label className="field">Texte de l’annonce<textarea name="offer" rows={12} defaultValue={EXAMPLE} /></label>
            <p className="error" role="alert">{error}</p>
            <button className="btn btn-primary" type="submit"><IconSpan name="target" />Analyser l’offre</button>
          </form>
        </section>
        <div className="stack-v c7">
          {loading ? (
            <section className="tile glass"><b>Lecture de l’annonce…</b><div className="progress mt"><i style={full ? { width: '100%' } : undefined} /></div></section>
          ) : (
            <>
              <section className="tile glass spot rise">
                <div className="row-between" style={{ justifyContent: 'flex-start', gap: 24 }}>
                  <Ring value={matchScore(result.base, accepted)} size={140} stroke={11} label="correspondance" />
                  <div style={{ flex: 1, minWidth: 220 }}>
                    <h3>Attentes repérées dans l’annonce</h3>
                    <div className="wrapline mt">
                      {result.found.map((t) => {
                        const ok = t.present || covered.has(t.label);
                        return (<span key={t.label} className={`chip ${ok ? 'good' : 'warn'}`}><Icon name={ok ? 'check' : 'alert'} />{t.label}</span>);
                      })}
                    </div>
                    <p className="muted small mt">Score simulé. N’ajoutez que des compétences que vous possédez.</p>
                  </div>
                </div>
              </section>
              <section className="tile glass rise" style={{ '--d': '.08s' } as CSSProperties}>
                <div className="card-head"><h3>Reformulations proposées</h3><span className="muted small">{accepted.length} sur {CHANGES.length} acceptée(s)</span></div>
                <div className="stack-v" style={{ gap: 10 }}>
                  {CHANGES.map((c, i) => (
                    <article key={c.section} className={`diff inner ${states[i] ?? ''}`}>
                      <div className="row-between">
                        <b className="small">{c.section}</b>
                        {states[i] && (<span className={`chip ${states[i] === 'accepted' ? 'good' : ''}`}>{states[i] === 'accepted' ? (<><Icon name="check" />Acceptée</>) : 'Refusée'}</span>)}
                      </div>
                      <del className="mt">{c.from}</del>
                      <ins>{c.to}</ins>
                      <div className="wrapline">
                        {states[i] ? (
                          <button className="btn btn-ghost btn-sm" type="button" onClick={() => set(i, undefined)}>Annuler</button>
                        ) : (
                          <>
                            <button className="btn btn-primary btn-sm" type="button" onClick={() => set(i, 'accepted')}><Icon name="check" />Accepter</button>
                            <button className="btn btn-ghost btn-sm" type="button" onClick={() => set(i, 'refused')}>Refuser</button>
                          </>
                        )}
                      </div>
                    </article>
                  ))}
                </div>
                <div className="wrapline mt"><button className="btn btn-primary" type="button" onClick={() => setSaved(true)}><IconSpan name="check" />Enregistrer la version adaptée</button></div>
              </section>
            </>
          )}
        </div>
      </div>
      {saved && (
        <Modal title="Version enregistrée" onClose={() => setSaved(false)}>
          <p className="muted">« CV adapté — Studio Lumen » serait ajouté à vos documents (simulation).</p>
          <div className="wrapline mt"><Link className="btn btn-primary" href="/documents">Voir mes documents</Link><Link className="btn btn-ghost" href="/lettres">Écrire la lettre</Link></div>
        </Modal>
      )}
    </AppShell>
  );
}
