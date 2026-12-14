'use client';

/* Adaptation d'un CV à une annonce. Les attentes et les écarts sont repérés par des règles, sans IA ;
   l'assistant propose des reformulations que la personne accepte, modifie ou refuse. */
import Link from 'next/link';
import { useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import { adaptCv, saveAdapted } from '@/features/ai/actions';
import { applySuggestion, suggestionLabel } from '@/features/ai/apply';
import { MIN_OFFER } from '@/features/ai/limits';
import { SuggestionList, type Choice } from '@/features/ai/SuggestionList';
import type { Suggestions } from '@/features/ai/types';
import { useAi } from '@/features/ai/useAi';
import { matchOffer } from '@/features/ats/keywords';
import { cvParts } from '@/features/ats/report';
import { CvPages, Fit } from '@/features/cv/CvPages';
import { layoutOf, type Cv } from '@/features/cv/model';
import type { CvDoc } from '@/features/cv/store';
import { EmptyState } from '@/features/states/EmptyState';
import { useApp } from '@/ui/AppProvider';
import { Icon, IconSpan } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { Ring } from '@/ui/Ring';
import { AppHeader, AppShell } from '@/ui/shells';

type Saved = { id: string; name: string; scoring: boolean; before?: number; after?: number; error?: string };

/* Le score ATS technique d'un CV : son PDF est produit puis relu, comme depuis l'écran d'analyse. */
async function technical(cvId: string, offer: string): Promise<number> {
  const response = await fetch('/api/analyses', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cvId, offer }) });
  const reply = (await response.json()) as { ok: true; data: { result: { technical: number } } } | { ok: false; error: string };
  if (!reply.ok) throw new Error(reply.error);
  return reply.data.result.technical;
}

export function AdaptationScreen({ docs, simulated }: { docs: CvDoc[]; simulated: boolean }) {
  const { toast } = useApp();
  const ai = useAi(simulated);
  const [cvId, setCvId] = useState(docs[0]?.id ?? '');
  const [offer, setOffer] = useState('');
  const [asked, setAsked] = useState<{ cvId: string; offer: string } | null>(null);
  const [proposals, setProposals] = useState<Suggestions | null>(null);
  const [choices, setChoices] = useState<Record<string, Choice>>({});
  const [compare, setCompare] = useState(false);
  const [saved, setSaved] = useState<Saved | null>(null);
  const [saving, setSaving] = useState(false);

  const doc = docs.find((d) => d.id === (asked?.cvId ?? cvId));
  const adapted = useMemo<Cv | undefined>(() => doc && (proposals?.suggestions ?? []).reduce((cv, s) => {
    const choice = choices[s.id];
    return choice?.state === 'accepted' ? applySuggestion(cv, s, choice.text) ?? cv : cv;
  }, doc.content), [doc, proposals, choices]);
  const before = useMemo(() => (doc && asked ? matchOffer(asked.offer, cvParts(doc.content)) : null), [doc, asked]);
  const after = useMemo(() => (adapted && asked ? matchOffer(asked.offer, cvParts(adapted)) : null), [adapted, asked]);
  const accepted = Object.values(choices).filter((c) => c.state === 'accepted').length;

  const reset = () => { setAsked(null); setProposals(null); setChoices({}); };

  /* D'abord l'analyse par règles, gratuite et immédiate. */
  function analyse(e: FormEvent) {
    e.preventDefault();
    if (offer.trim().length < MIN_OFFER) return ai.setError(`Collez une annonce plus complète (${MIN_OFFER} caractères minimum).`);
    ai.setError('');
    reset();
    setAsked({ cvId, offer: offer.trim() });
  }

  const propose = () => asked && ai.run('adapt', () => adaptCv(asked.cvId, asked.offer), (data) => { setProposals(data); setChoices({}); });

  async function save() {
    if (!doc || !adapted || !asked) return;
    setSaving(true);
    const name = `${doc.name} — adapté (${asked.offer.split('\n')[0]!.slice(0, 30).trim()})`.slice(0, 80);
    const reply = await saveAdapted(doc.id, adapted, name);
    setSaving(false);
    if (!reply.ok) return toast(reply.error);
    const done = { id: reply.data.id, name };
    setSaved({ ...done, scoring: true });
    try {
      const first = await technical(doc.id, asked.offer);
      const second = await technical(done.id, asked.offer);
      setSaved({ ...done, scoring: false, before: first, after: second });
    } catch (error) {
      setSaved({ ...done, scoring: false, error: error instanceof Error ? error.message : 'Le score n’a pas pu être recalculé.' });
    }
  }

  return (
    <AppShell page="adaptation">
      <AppHeader title="Adapter le CV à une offre" sub="Vous validez chaque changement">
        <Link className="btn btn-ghost btn-sm" href="/lettres"><IconSpan name="mail" />Écrire la lettre</Link>
      </AppHeader>
      {!docs.length ? (
        <section className="glass rise" style={{ padding: 24, borderRadius: 30 }}>
          <EmptyState icon="file" title="Aucun CV à adapter" text="Créez ou importez d’abord un CV."><Link className="btn btn-primary btn-sm" href="/createur">Créer un CV</Link></EmptyState>
        </section>
      ) : (
        <div className="bento">
          <section className="tile glass rise c5 self-start">
            <div className="card-head"><h3>L’offre visée</h3></div>
            <form className="form" onSubmit={analyse}>
              <label className="field">CV de départ<select value={cvId} onChange={(e) => { setCvId(e.target.value); reset(); }}>{docs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
              <label className="field">Texte de l’annonce<textarea name="offer" rows={12} maxLength={8000} value={offer} onChange={(e) => setOffer(e.target.value)} placeholder="Collez ici le texte complet de l’offre." /></label>
              <p className="error" role="alert">{ai.error}</p>
              <button className="btn btn-primary" type="submit"><IconSpan name="target" />Analyser l’offre</button>
            </form>
          </section>
          <div className="stack-v c7">
            {!asked || !doc ? (
              <section className="tile glass rise"><h3>Comment ça marche</h3><p className="muted small mt">Les attentes de l’annonce et les écarts avec votre CV sont repérés immédiatement, sans IA. L’assistant peut ensuite proposer des reformulations : rien n’est modifié sans votre accord, et votre CV d’origine est conservé.</p></section>
            ) : (
              <>
                <section className="tile glass spot rise">
                  <div className="row-between" style={{ justifyContent: 'flex-start', gap: 24 }}>
                    {after?.score != null && <Ring key={after.score} value={after.score} size={140} stroke={11} label="correspondance" />}
                    <div style={{ flex: 1, minWidth: 220 }}>
                      <h3>Attentes repérées dans l’annonce</h3>
                      <div className="wrapline mt" data-terms="">
                        {after?.terms.map((t) => (<span key={t.term} className={`chip ${t.found.length ? 'good' : 'warn'}`}><Icon name={t.found.length ? 'check' : 'alert'} />{t.term}</span>))}
                      </div>
                      <p className="muted small mt">
                        {after?.score == null ? 'L’annonce contient trop peu de termes pour calculer une correspondance. ' : before?.score != null && before.score !== after.score ? `CV d’origine : ${before.score} · version adaptée : ${after.score}. ` : ''}
                        Les attentes absentes sont des écarts : ne les ajoutez que si vous les possédez.
                      </p>
                    </div>
                  </div>
                </section>
                <section className="tile glass rise" style={{ '--d': '.08s' } as CSSProperties}>
                  <div className="card-head"><h3>Reformulations proposées</h3>{proposals && <span className="muted small">{accepted} sur {proposals.suggestions.length} acceptée(s)</span>}</div>
                  {!proposals ? (
                    <>
                      <p className="muted small">{simulated ? 'Assistant en simulation : les retouches proposées sont mécaniques et ne viennent pas d’un modèle d’IA.' : 'Claude propose des reformulations à partir de votre parcours, sans rien ajouter.'}</p>
                      <div className="wrapline mt"><button className="btn btn-primary" type="button" disabled={Boolean(ai.busy)} onClick={propose}><IconSpan name="wand" />{ai.busy ? 'Lecture de l’annonce…' : 'Proposer des reformulations'}</button></div>
                    </>
                  ) : (
                    <>
                      {proposals.rejected > 0 && <p className="muted small">{proposals.rejected} proposition(s) écartée(s) : elles ajoutaient des informations absentes de votre CV.</p>}
                      {!proposals.suggestions.length && <p className="muted small">Aucune reformulation proposée pour ce CV.</p>}
                      <SuggestionList items={proposals.suggestions} choices={choices} label={(s) => suggestionLabel(doc.content, s)}
                        onChoose={(s, choice) => setChoices((current) => {
                          const rest = Object.fromEntries(Object.entries(current).filter(([key]) => key !== s.id));
                          return choice ? { ...rest, [s.id]: choice } : rest;
                        })} />
                      <div className="wrapline mt">
                        <button className="btn btn-primary" type="button" disabled={!accepted || saving} onClick={save}><IconSpan name="check" />{saving ? 'Enregistrement…' : 'Enregistrer la version adaptée'}</button>
                        <button className="btn btn-ghost" type="button" disabled={!accepted} onClick={() => setCompare(true)}>Comparer les versions</button>
                      </div>
                    </>
                  )}
                </section>
              </>
            )}
          </div>
        </div>
      )}
      {ai.dialog}
      {compare && doc && adapted && (
        <Modal title="Original et version adaptée" wide onClose={() => setCompare(false)}>
          <div className="compare-cvs">
            {([['Original', doc.content], ['Version adaptée', adapted]] as const).map(([title, content]) => (
              <figure key={title}>
                <figcaption className="small muted">{title}</figcaption>
                <CvPages cv={content} accent={doc.accent} {...layoutOf(doc.model)} frame={(sheet) => <div className="cv-page"><Fit>{sheet}</Fit></div>} />
              </figure>
            ))}
          </div>
        </Modal>
      )}
      {saved && (
        <Modal title="Version enregistrée" onClose={() => setSaved(null)}>
          <p className="muted">« {saved.name} » est dans vos documents. Votre CV d’origine n’a pas changé.</p>
          <p className="muted small mt" role="status">
            {saved.scoring ? 'Calcul du score ATS technique avant et après…' : saved.error ?? `Score ATS technique : ${saved.before} avant, ${saved.after} après. Le détail est dans l’historique des analyses.`}
          </p>
          <div className="wrapline mt"><Link className="btn btn-primary" href={`/createur?cv=${saved.id}`}>Ouvrir la version adaptée</Link><Link className="btn btn-ghost" href="/lettres">Écrire la lettre</Link></div>
        </Modal>
      )}
    </AppShell>
  );
}
