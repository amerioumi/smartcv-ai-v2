'use client';

import { useMemo, useState, type CSSProperties } from 'react';
import { demoCv } from '@/features/demo/data';
import { useApp } from '@/ui/AppProvider';
import { Icon, IconSpan } from '@/ui/icons';
import { Lens } from '@/ui/Lens';
import { Ring } from '@/ui/Ring';
import { AppHeader, AppShell } from '@/ui/shells';
import { CvFit } from './CvPaper';
import { Editor } from './Editor';
import { ACCENTS, type Template, type Variant } from './model';
import { score } from './score';
import { suggestions } from './suggestions';

const LABELS: [Template, string][] = [['colonne', 'Colonne'], ['classique', 'Classique'], ['lateral', 'Latéral']];

type Props = { initialTemplate: Template; initialVariant?: Variant; initialAccent: string };

export function CreatorScreen({ initialTemplate, initialVariant, initialAccent }: Props) {
  const { toast } = useApp();
  const [cv, setCv] = useState(demoCv);
  const [template, setTemplate] = useState(initialTemplate);
  const [variant, setVariant] = useState(initialVariant);
  const [accent, setAccent] = useState(initialAccent);
  const [zoom, setZoom] = useState(1);
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [applied, setApplied] = useState<ReadonlySet<string>>(new Set());
  const result = useMemo(() => score(cv), [cv]);
  const pending = suggestions.filter((s) => !applied.has(s.id));
  const zoomBy = (delta: number) => setZoom((z) => Math.max(0.6, Math.min(1.6, z + delta)));

  return (
    <AppShell page="createur">
      <AppHeader title="CV — Designer produit senior" sub="CV d’exemple fictif" rise={false}>
        <button className="btn btn-primary btn-sm" type="button" onClick={() => toast('L’export PDF arrivera avec la phase 3.')}><IconSpan name="down" />Exporter</button>
      </AppHeader>
      <div className="mtabs">
        <div className="seg glass">
          <button type="button" aria-pressed={view === 'edit'} onClick={() => setView('edit')}>Éditer</button>
          <button type="button" aria-pressed={view === 'preview'} onClick={() => setView('preview')}>Aperçu</button>
        </div>
      </div>

      <div className="creator" data-view={view}>
        <section className="pane-edit glass rise"><Editor cv={cv} onChange={setCv} /></section>
        <section className="pane-preview">
          <div className="stage" style={{ '--zoom': zoom } as CSSProperties}>
            <div className="cv-wrap"><div data-cv-live=""><CvFit cv={cv} template={template} accent={accent} variant={variant} /></div></div>
          </div>
          <Lens className="dock glass lens">
            <div>
              <div className="seg" role="group" aria-label="Modèle">
                {LABELS.map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={id === template} onClick={() => { setTemplate(id); setVariant(undefined); }}>{label}</button>
                ))}
              </div>
            </div>
            <div>
              <div className="swatches" role="group" aria-label="Couleur du CV">
                {ACCENTS.map(([color, label]) => (
                  <button key={color} type="button" className="swatch" style={{ '--c': color } as CSSProperties} aria-label={label} title={label} aria-pressed={color === accent} onClick={() => setAccent(color)} />
                ))}
              </div>
            </div>
            <div>
              <div className="zoom">
                <button className="iconbtn" type="button" aria-label="Réduire" onClick={() => zoomBy(-0.1)}><Icon name="minus" /></button>
                <span className="num">{Math.round(zoom * 100)} %</span>
                <button className="iconbtn" type="button" aria-label="Agrandir" onClick={() => zoomBy(0.1)}><Icon name="plus" /></button>
              </div>
            </div>
          </Lens>
        </section>
        <div className="pane-help">
          <section className="glass spot rise" style={{ '--d': '.08s' } as CSSProperties}>
            <div className="score-line">
              <Ring value={result.total} size={112} stroke={9} label="Score ATS" />
              <div><b className="t">Lisibilité du CV</b><span className="muted small">Score simulé, mis à jour à chaque frappe.</span></div>
            </div>
          </section>
          <section className="glass spot rise" style={{ '--d': '.14s' } as CSSProperties}>
            <div className="card-head"><h3>Critères</h3></div>
            <div>
              <div className="hbars">
                {result.parts.map(([label, value]) => (
                  <div key={label} className="hbar" tabIndex={0} title={`${label} : ${value} sur 100`}>
                    <span>{label}</span><span className="t"><i style={{ '--w': `${value}%` } as CSSProperties} /></span><b className="num">{value}</b>
                  </div>
                ))}
              </div>
            </div>
          </section>
          <section className="glass rise" style={{ '--d': '.2s' } as CSSProperties}>
            <div className="card-head"><h3>Suggestions de l’IA</h3><span className="muted small">simulées</span></div>
            <div className="sugg">
              {pending.map((s) => (
                <article key={s.id} className="inner">
                  <h4>{s.title}</h4>
                  <p>{s.text}</p>
                  <button className="btn btn-primary btn-sm" type="button" onClick={() => { setCv(s.apply(cv)); setApplied(new Set([...applied, s.id])); toast('Suggestion appliquée au CV.'); }}><Icon name="wand" />Appliquer</button>
                </article>
              ))}
              {!pending.length && (<article className="inner"><h4>Tout est appliqué</h4><p style={{ margin: 0 }}>Relisez le CV : chaque formulation doit rester vraie.</p></article>)}
            </div>
          </section>
        </div>
      </div>
    </AppShell>
  );
}
