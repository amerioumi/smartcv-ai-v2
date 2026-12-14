'use client';

/* Analyse ATS : trois mesures distinctes (compatibilité technique, contenu, adéquation à une offre), le
   détail de chaque règle, et l'historique. Rien ne corrige le CV à la place de la personne. */
import Link from 'next/link';
import { useRef, useState, type CSSProperties } from 'react';
import { EmptyState } from '@/features/states/EmptyState';
import { FILE } from '@/features/import/types';
import { useApp } from '@/ui/AppProvider';
import { Icon, IconSpan } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { Ring } from '@/ui/Ring';
import { AppHeader, AppShell } from '@/ui/shells';
import { ignoreTerms, loadAnalysis, removeAnalysis } from './actions';
import { GROUPS, POINTS, verdict, type Rule } from './engine';
import type { Analysis, Summary } from './store';

const delay = (d: string) => ({ '--d': d }) as CSSProperties;
const FILTERS = [['all', 'Tous'], ['major', 'Prioritaires'], ['ok', 'Acquis']] as const;
const day = (iso: string) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Paris' });
/* Une règle qui pèse lourd et n'est pas acquise passe en premier. */
const major = (r: Rule) => r.status === 'fail' || (r.status === 'warn' && r.weight >= 10);
const rank = (r: Rule) => (r.status === 'ok' ? 0 : r.weight * (1 - POINTS[r.status]));

type Props = { cvs: { id: string; name: string }[]; history: Summary[]; latest: Analysis | null };

export function AtsScreen({ cvs, history: initial, latest }: Props) {
  const { toast } = useApp();
  const [history, setHistory] = useState(initial);
  const [current, setCurrent] = useState(latest);
  const [source, setSource] = useState<string>(latest?.cvId ?? cvs[0]?.id ?? 'file');
  const [offer, setOffer] = useState(latest?.offer ?? '');
  const [file, setFile] = useState<File | null>(null);
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [raw, setRaw] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  async function run() {
    if (source === 'file' && !file) return setError('Choisissez un fichier PDF ou Word.');
    if (file && source === 'file' && file.size > FILE.maxBytes) return setError('Fichier trop lourd : 5 Mo au maximum.');
    setError('');
    setBusy(true);
    let init: RequestInit;
    if (source === 'file') {
      const body = new FormData();
      body.set('file', file!);
      body.set('offer', offer);
      init = { method: 'POST', body };
    } else init = { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cvId: source, offer }) };
    try {
      const reply = await (await fetch('/api/analyses', init)).json();
      if (reply.ok) {
        const done = reply.data as Analysis;
        setCurrent(done);
        setHistory((list) => [done, ...list]);
        toast('Analyse terminée.');
      } else setError(reply.error);
    } catch {
      setError('Connexion impossible. Réessayez.');
    }
    setBusy(false);
  }

  async function show(id: string) {
    const reply = await loadAnalysis(id);
    if (!reply.ok) return toast(reply.error);
    setCurrent(reply.data);
    setOffer(reply.data.offer);
    if (reply.data.cvId) setSource(reply.data.cvId);
  }

  async function remove(id: string) {
    const reply = await removeAnalysis(id);
    if (!reply.ok) return toast(reply.error);
    const rest = history.filter((h) => h.id !== id);
    setHistory(rest);
    if (current?.id === id) { setCurrent(null); if (rest[0]) void show(rest[0].id); }
    toast('Analyse supprimée.');
  }

  async function toggle(term: string) {
    if (!current?.result.match) return;
    const ignored = current.result.match.terms.filter((t) => (t.term === term ? !t.ignored : t.ignored)).map((t) => t.term);
    const reply = await ignoreTerms(current.id, ignored);
    if (!reply.ok) return toast(reply.error);
    setCurrent(reply.data);
    setHistory((list) => list.map((h) => (h.id === reply.data.id ? { ...h, match: reply.data.match } : h)));
  }

  const result = current?.result;
  const rules = result ? [...result.rules].sort((a, b) => rank(b) - rank(a)) : [];
  const left = rules.filter((r) => r.status !== 'ok').length;
  const shown = rules.filter((r) => filter === 'all' || (filter === 'major' ? major(r) : r.status === 'ok'));
  const bars: [string, number, string][] = result
    ? [
        ...result.groups.map(([g, v]) => [GROUPS[g].label, v, GROUPS[g].text] as [string, number, string]),
        ['Contenu', result.content, GROUPS.contenu.text],
        ...(result.match?.score != null ? [['Adéquation', result.match.score, 'Part des termes de l’offre présents dans le CV.'] as [string, number, string]] : []),
      ]
    : [];
  const missing = result?.match?.terms.filter((t) => !t.ignored && !t.found.length) ?? [];

  return (
    <AppShell page="ats">
      <AppHeader title="Analyse ATS détaillée" sub={current ? `${current.label} · analyse du ${day(current.createdAt)}` : 'Aucune analyse pour l’instant'}>
        {current?.cvId && <Link className="btn btn-primary btn-sm" href={`/createur?cv=${current.cvId}`}><IconSpan name="edit" />Ouvrir le CV</Link>}
      </AppHeader>
      <div className="bento">
        <section className="tile glass rise wide-tile" aria-label="Nouvelle analyse">
          <div className="card-head"><h3>Nouvelle analyse</h3><span className="muted small">le PDF réellement produit est relu</span></div>
          <div className="launch">
            <div className="stack-v" style={{ gap: 10 }}>
              <label className="field">Document à analyser
                <select value={source} onChange={(e) => { setSource(e.target.value); setError(''); }}>
                  {cvs.map((c) => (<option key={c.id} value={c.id}>{c.name}</option>))}
                  <option value="file">Un fichier de mon appareil…</option>
                </select>
              </label>
              {source === 'file' && (
                <div className="wrapline">
                  <button className="btn btn-ghost btn-sm" type="button" onClick={() => input.current?.click()}><IconSpan name="upload" />Choisir un fichier</button>
                  <span className="small muted">{file ? file.name : 'PDF ou Word, 5 Mo maximum'}</span>
                </div>
              )}
              <input ref={input} type="file" accept={FILE.accept} hidden aria-label="Fichier à analyser" onChange={(e) => { setFile(e.target.files?.[0] ?? null); setError(''); }} />
              <button className="btn btn-primary btn-sm self-start" type="button" disabled={busy} onClick={run}><IconSpan name="scan" />{busy ? 'Analyse en cours…' : 'Analyser'}</button>
              {error && <p className="error" role="alert">{error}</p>}
            </div>
            <label className="field">Offre d’emploi (facultative)
              <textarea rows={5} maxLength={8000} value={offer} placeholder="Collez ici le texte de l’annonce pour mesurer l’adéquation." onChange={(e) => setOffer(e.target.value)} />
            </label>
          </div>
        </section>

        {!result ? (
          <section className="tile glass rise wide-tile">
            <EmptyState icon="scan" title="Aucune analyse pour l’instant" text="Choisissez un CV ou un fichier, puis lancez l’analyse. Les résultats sont gardés dans votre historique." />
          </section>
        ) : (
          <>
            <section className="tile glass spot rise c4" style={{ alignItems: 'center', textAlign: 'center', justifyContent: 'space-between', gap: 14 }} aria-label="Scores">
              <div className="card-head" style={{ alignSelf: 'stretch' }}><h3>Compatibilité technique</h3><span className="chip">{left ? `${left} point${left > 1 ? 's' : ''} à traiter` : 'Tout est acquis'}</span></div>
              <Ring value={busy ? 0 : result.technical} size={190} stroke={13} label="sur 100" />
              <div>
                <h2>{verdict(result.technical)}</h2>
                <p className="small">Contenu : <b className="num">{result.content}</b> sur 100{result.match?.score != null && <> · Adéquation à l’offre : <b className="num">{result.match.score}</b> sur 100</>}</p>
                <p className="muted small">Estimation par règles, pas une garantie d’entretien.</p>
              </div>
            </section>
            <section className="tile glass rise c8" style={delay('.06s')}>
              <div className="card-head"><h3>Détail par critère</h3><span className="muted small">sur 100</span></div>
              <div className="stack-v" style={{ flex: 1, justifyContent: 'center' }}>
                {bars.map(([label, value, text]) => (
                  <div key={label}>
                    <div className="hbar" style={{ gridTemplateColumns: '96px 1fr 36px' }} tabIndex={0} title={`${label} : ${value} sur 100`}>
                      <span>{label}</span><span className="t"><i style={{ '--w': `${value}%` } as CSSProperties} /></span><b className="num">{value}</b>
                    </div>
                    <p className="muted small" style={{ margin: '4px 0 0 106px' }}>{text}</p>
                  </div>
                ))}
              </div>
            </section>
            <section className="tile glass rise c8" style={delay('.1s')} aria-label="Points à corriger">
              <div className="row-between" style={{ marginBottom: 12 }}>
                <h3 style={{ fontSize: 15 }}>Points à corriger</h3>
                <div className="seg">{FILTERS.map(([id, label]) => (<button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>))}</div>
              </div>
              <div className="stack-v" style={{ gap: 10 }}>
                {shown.map((r) => (
                  <article key={r.id} className="issue inner">
                    <span className={`chip ${r.status === 'ok' ? 'good' : 'warn'}`}><Icon name={r.status === 'ok' ? 'check' : 'alert'} />{r.status === 'ok' ? 'Acquis' : major(r) ? 'Prioritaire' : 'Conseil'}</span>
                    <div><b>{r.title}</b><p>{r.detail}{r.advice ? ` ${r.advice}` : ''}</p></div>
                    <span className="muted small num" title="Points obtenus sur le poids de la règle">{r.weight * POINTS[r.status]}/{r.weight}</span>
                  </article>
                ))}
                {!shown.length && <p className="muted">Aucun point dans cette catégorie.</p>}
              </div>
              <details className="mt">
                <summary className="small">Comment ces notes sont calculées</summary>
                <p className="muted small">Chaque règle a un poids, affiché à droite. Acquise, elle rapporte tout son poids ; à surveiller, la moitié. La note technique additionne les règles de lecture, de structure, de coordonnées et de mise en forme ; la note de contenu, celles sur le texte ; l’adéquation, les termes de l’offre retrouvés. Aucune note ne reproduit un logiciel de recrutement précis.</p>
              </details>
            </section>
            <div className="stack-v c4">
              <section className="tile glass rise" style={delay('.14s')} aria-label="Mots-clés de l’offre">
                <div className="card-head"><h3>Mots-clés de l’offre</h3></div>
                {result.match?.terms.length ? (
                  <>
                    <div className="kw">
                      {result.match.terms.map((t) => (
                        <button key={t.term} type="button" className={`chip ${t.found.length ? 'good' : 'warn'}${t.ignored ? ' off' : ''}`} aria-pressed={!t.ignored}
                          title={t.ignored ? 'Écarté. Cliquer pour le reprendre.' : `${t.found.length ? `Présent : ${t.found.join(', ')}` : 'Absent du CV'}. Cliquer pour l’écarter s’il est sans rapport.`} onClick={() => toggle(t.term)}>
                          <Icon name={t.found.length ? 'check' : 'alert'} />{t.term}
                        </button>
                      ))}
                    </div>
                    {result.match.score == null && <p className="muted small mt">Trop peu de termes pour donner une note.</p>}
                    {missing.length > 0 && <p className="small mt">Absents : ne mentionnez « {missing[0]!.term} »{missing.length > 1 ? ' et les autres' : ''} que si vous le pratiquez réellement, dans vos compétences ou l’expérience concernée.</p>}
                  </>
                ) : <p className="muted small">Collez une offre puis relancez l’analyse pour mesurer l’adéquation.</p>}
              </section>
              <section className="tile glass rise" style={delay('.18s')}>
                <div className="card-head"><h3>Ce que lit le logiciel</h3></div>
                <p className="muted small">Le texte extrait, sans mise en page.</p>
                <button className="btn btn-ghost btn-sm mt self-start" type="button" onClick={() => setRaw(true)}><IconSpan name="file" />Afficher le texte brut</button>
              </section>
            </div>
          </>
        )}

        {history.length > 0 && (
          <section className="tile glass rise wide-tile" aria-label="Historique">
            <div className="card-head"><h3>Historique des analyses</h3><span className="muted small">{history.length}</span></div>
            <ul className="history">
              {history.map((h) => (
                <li key={h.id}>
                  <button className="grow" type="button" aria-current={h.id === current?.id} onClick={() => show(h.id)}>
                    {h.label} <span className="muted small">· {day(h.createdAt)}</span>
                  </button>
                  <span className="chip num">Technique {h.technical}</span>
                  <span className="chip num">Contenu {h.content}</span>
                  {h.match !== null && <span className="chip num">Offre {h.match}</span>}
                  <button className="btn btn-ghost btn-sm" type="button" aria-label={`Supprimer l’analyse de ${h.label}`} onClick={() => remove(h.id)}>Supprimer</button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
      {raw && result && (<Modal title="Texte extrait du CV" wide onClose={() => setRaw(false)}><div className="well raw">{result.text}</div></Modal>)}
    </AppShell>
  );
}
