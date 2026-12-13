'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { demoCv } from '@/features/demo/data';
import { useApp } from '@/ui/AppProvider';
import { Icon, IconSpan } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { Ring } from '@/ui/Ring';
import { AppHeader, AppShell } from '@/ui/shells';
import { CRITERIA, criterionScores, extractText, ISSUES, totalScore, verdict } from './analysis';

const delay = (d: string) => ({ '--d': d }) as CSSProperties;
const KEYWORDS = [['Design system', true], ['Prototypage', true], ['Figma', true], ['Recherche utilisateur', true], ['Tests utilisateurs', false], ['Accessibilité', false]] as const;
const FILTERS = [['all', 'Tous'], ['major', 'Prioritaires'], ['ok', 'Acquis']] as const;

export function AtsScreen() {
  const { toast } = useApp();
  const [done, setDone] = useState<ReadonlySet<number>>(new Set());
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const [rerunning, setRerunning] = useState(false);
  const [raw, setRaw] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const scores = criterionScores(done);
  const total = totalScore(done);
  const left = ISSUES.filter((x, i) => !x.ok && !done.has(i)).length;
  const issues = ISSUES.map((x, i) => ({ x, i, good: Boolean(x.ok) || done.has(i) })).filter(
    ({ x, i, good }) => filter === 'all' || (filter === 'major' ? x.major && !done.has(i) : good),
  );
  const rerun = () => {
    setRerunning(true);
    timer.current = setTimeout(() => { setRerunning(false); toast('Analyse terminée.'); }, 700);
  };

  return (
    <AppShell page="ats">
      <AppHeader title="Analyse ATS détaillée" sub="CV — Designer produit senior · analyse simulée">
        <button className="btn btn-ghost btn-sm" type="button" onClick={rerun}><IconSpan name="scan" />Relancer</button>
        <Link className="btn btn-primary btn-sm" href="/createur"><IconSpan name="edit" />Ouvrir le CV</Link>
      </AppHeader>
      <div className="bento">
        <section className="tile glass spot rise c4" style={{ alignItems: 'center', textAlign: 'center', justifyContent: 'space-between', gap: 14 }}>
          <div className="card-head" style={{ alignSelf: 'stretch' }}><h3>Score global</h3><span className="chip">{left ? `${left} point${left > 1 ? 's' : ''} à traiter` : 'Tout est traité'}</span></div>
          <Ring value={rerunning ? 0 : total} size={190} stroke={13} label="sur 100" />
          <div><h2>{verdict(total)}</h2><p className="muted small">Estimation de lisibilité, pas une garantie d’entretien.</p></div>
        </section>
        <section className="tile glass rise c8" style={delay('.06s')}>
          <div className="card-head"><h3>Détail par critère</h3><span className="muted small">sur 100</span></div>
          <div className="stack-v" style={{ flex: 1, justifyContent: 'center' }}>
            {CRITERIA.map(([label, , text], i) => (
              <div key={label}>
                <div className="hbar" style={{ gridTemplateColumns: '96px 1fr 36px' }} tabIndex={0} title={`${label} : ${scores[i]} sur 100`}>
                  <span>{label}</span><span className="t"><i style={{ '--w': `${scores[i]}%` } as CSSProperties} /></span><b className="num">{scores[i]}</b>
                </div>
                <p className="muted small" style={{ margin: '4px 0 0 106px' }}>{text}</p>
              </div>
            ))}
          </div>
        </section>
        <section className="tile glass rise c8" style={delay('.1s')}>
          <div className="row-between" style={{ marginBottom: 12 }}>
            <h3 style={{ fontSize: 15 }}>Points à corriger</h3>
            <div className="seg">{FILTERS.map(([id, label]) => (<button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>))}</div>
          </div>
          <div className="stack-v" style={{ gap: 10 }}>
            {issues.map(({ x, i, good }) => (
              <article key={x.title} className={`issue inner${done.has(i) ? ' done' : ''}`}>
                <span className={`chip ${good ? 'good' : 'warn'}`}><Icon name={good ? 'check' : 'alert'} />{good ? 'Acquis' : x.major ? 'Prioritaire' : 'Conseil'}</span>
                <div><b>{x.title}</b><p>{x.text}</p></div>
                {!good && (<button className="btn btn-ghost btn-sm" type="button" onClick={() => { setDone(new Set([...done, i])); toast('Correction appliquée (simulation).'); }}><Icon name="wand" />Corriger</button>)}
              </article>
            ))}
            {!issues.length && <p className="muted">Aucun point dans cette catégorie.</p>}
          </div>
        </section>
        <div className="stack-v c4">
          <section className="tile glass rise" style={delay('.14s')}>
            <div className="card-head"><h3>Mots-clés du métier</h3></div>
            <div className="kw">
              {KEYWORDS.map(([word, present]) => {
                const ok = present || done.has(1);
                return (<span key={word} className={`chip ${ok ? 'good' : 'warn'}`}><Icon name={ok ? 'check' : 'alert'} />{word}</span>);
              })}
            </div>
          </section>
          <section className="tile glass rise" style={delay('.18s')}>
            <div className="card-head"><h3>Ce que lit le logiciel</h3></div>
            <p className="muted small">Le texte extrait, sans mise en page.</p>
            <button className="btn btn-ghost btn-sm mt self-start" type="button" onClick={() => setRaw(true)}><IconSpan name="file" />Afficher le texte brut</button>
          </section>
        </div>
      </div>
      {raw && (<Modal title="Texte extrait du CV" wide onClose={() => setRaw(false)}><div className="well raw">{extractText(demoCv)}</div></Modal>)}
    </AppShell>
  );
}
