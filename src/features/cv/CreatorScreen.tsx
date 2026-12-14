'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { CvAssistant } from '@/features/ai/CvAssistant';
import { EmptyState } from '@/features/states/EmptyState';
import { useApp } from '@/ui/AppProvider';
import { Icon, IconSpan } from '@/ui/icons';
import { Lens } from '@/ui/Lens';
import { Modal } from '@/ui/Modal';
import { Ring } from '@/ui/Ring';
import { AppHeader, AppShell } from '@/ui/shells';
import { createCv } from './actions';
import { advice } from './advice';
import { CvPages, Fit } from './CvPages';
import { downloadExport } from './download';
import { Editor } from './Editor';
import { PHOTO_SHAPES, shownPhoto } from './photo';
import { PhotoField } from './PhotoField';
import { ACCENTS, layoutOf, MODEL_NAMES, type Model, type Template } from './model';
import { score } from './score';
import type { CvDoc } from './store';
import { useAutosave, type SaveState } from './useAutosave';
import { VersionsModal } from './VersionsModal';

const LABELS: [Template, string][] = [['colonne', 'Colonne'], ['classique', 'Classique'], ['lateral', 'Latéral']];
const STATUS: Record<SaveState, string> = {
  saved: 'Enregistré', pending: 'Modifications en cours…', saving: 'Enregistrement…',
  offline: 'Hors ligne : une copie reste sur cet appareil', conflict: 'Modifié ailleurs', error: 'Non enregistré',
};

type Choice = { model: Model; accent: string };
/* `choice` : modèle demandé depuis la bibliothèque. `fresh` : « Nouveau CV ». */
type Props = { doc: CvDoc | null; choice?: Choice; fresh: boolean; exportFormat: string; simulated: boolean };

export function CreatorScreen({ doc, choice, fresh, exportFormat, simulated }: Props) {
  const router = useRouter();
  const { toast } = useApp();
  const started = useRef(false);

  const create = useCallback(async (from?: Choice) => {
    const reply = await createCv(from);
    if (!reply.ok) { toast(reply.error); router.replace('/documents'); return; }
    router.replace(`/createur?cv=${reply.data.id}`);
  }, [router, toast]);

  useEffect(() => {
    if (!fresh || started.current) return;
    started.current = true;
    void create(choice);
  }, [fresh, choice, create]);

  if (fresh) return (<AppShell page="createur"><AppHeader title="Nouveau CV" sub="Création en cours…" /></AppShell>);
  if (!doc) {
    return (
      <AppShell page="createur">
        <AppHeader title="Créateur de CV" sub="Vos CV sont enregistrés automatiquement" />
        <section className="glass rise" style={{ padding: 24, borderRadius: 30 }}>
          <EmptyState icon="file" title="Aucun CV pour l’instant" text={choice ? `Créez votre premier CV avec le modèle ${MODEL_NAMES[choice.model]}.` : 'Créez votre premier CV : vos coordonnées sont reprises de votre profil.'}>
            <button className="btn btn-primary btn-sm" type="button" onClick={() => create(choice)}>Créer mon premier CV</button>
          </EmptyState>
        </section>
      </AppShell>
    );
  }
  return <CvEditor key={doc.id} doc={doc} choice={choice} exportFormat={exportFormat} simulated={simulated} onCreate={create} />;
}

function CvEditor({ doc, choice, exportFormat, simulated, onCreate }: { doc: CvDoc; choice?: Choice; exportFormat: string; simulated: boolean; onCreate: (from: Choice) => void }) {
  const router = useRouter();
  const { toast } = useApp();
  const { value, change, state, message, flush, adopt, resolve, recovered, recover } = useAutosave(doc);
  const { content: cv, model, accent } = value;
  const layout = layoutOf(model);
  const [photo, setPhoto] = useState(doc.photo);
  const [zoom, setZoom] = useState(1);
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [dialog, setDialog] = useState<'export' | 'versions' | 'model' | null>(choice ? 'model' : null);
  const [exporting, setExporting] = useState(false);
  const result = useMemo(() => score(cv), [cv]);
  const tips = useMemo(() => advice(cv), [cv]);
  const zoomBy = (delta: number) => setZoom((z) => Math.max(0.6, Math.min(1.6, z + delta)));
  const settle = () => { setDialog(null); if (choice) router.replace(`/createur?cv=${doc.id}`); };

  async function exportAs(format: 'pdf' | 'word') {
    setExporting(true);
    /* Le fichier est produit depuis la version enregistrée. */
    const error = (await flush()) ? await downloadExport(doc.id, format) : 'La dernière modification n’est pas encore enregistrée.';
    setExporting(false);
    if (error) toast(error); else setDialog(null);
  }

  const formats: ['pdf' | 'word', string][] = [['pdf', 'PDF'], ['word', 'Word']];
  if (exportFormat === 'docx' || exportFormat === 'word') formats.reverse();

  return (
    <AppShell page="createur">
      <AppHeader title={doc.name} sub={STATUS[state]} rise={false}>
        <button className="btn btn-ghost btn-sm" type="button" onClick={() => setDialog('versions')}>Versions</button>
        <button className="btn btn-primary btn-sm" type="button" onClick={() => setDialog('export')}><IconSpan name="down" />Exporter</button>
      </AppHeader>
      <div className="mtabs">
        <div className="seg glass">
          <button type="button" aria-pressed={view === 'edit'} onClick={() => setView('edit')}>Éditer</button>
          <button type="button" aria-pressed={view === 'preview'} onClick={() => setView('preview')}>Aperçu</button>
        </div>
      </div>
      {state === 'error' && <p className="error" role="alert">{message}</p>}

      <div className="creator" data-view={view}>
        <section className="pane-edit glass rise"><Editor cv={cv} onChange={(content) => change({ ...value, content })} photo={<PhotoField cvId={doc.id} photo={photo} shape={PHOTO_SHAPES[model]} onChange={setPhoto} />} /></section>
        <section className="pane-preview">
          <div className="stage" style={{ '--zoom': zoom } as CSSProperties}>
            <div className="cv-wrap">
              <div data-cv-live="">
                <CvPages cv={cv} accent={accent} {...layout} photo={shownPhoto(doc.id, photo)} frame={(sheet, i, total) => (
                  <div className="cv-page">
                    <Fit>{sheet}</Fit>
                    {total > 1 && <p className="small muted page-no">Page {i + 1} sur {total}</p>}
                  </div>
                )} />
              </div>
            </div>
          </div>
          <Lens className="dock glass lens">
            <div>
              <div className="seg" role="group" aria-label="Modèle">
                {LABELS.map(([id, label]) => (
                  <button key={id} type="button" aria-pressed={id === layout.template} onClick={() => change({ ...value, model: id })}>{label}</button>
                ))}
              </div>
            </div>
            <div>
              <div className="swatches" role="group" aria-label="Couleur du CV">
                {ACCENTS.map(([color, label]) => (
                  <button key={color} type="button" className="swatch" style={{ '--c': color } as CSSProperties} aria-label={label} title={label} aria-pressed={color === accent} onClick={() => change({ ...value, accent: color })} />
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
              <Ring value={result.total} size={112} stroke={9} label="Complétude" />
              <div><b className="t">Complétude du CV</b><span className="muted small">D’après les champs remplis. Ce n’est pas un score ATS.</span></div>
            </div>
          </section>
          <section className="glass spot rise" style={{ '--d': '.14s' } as CSSProperties}>
            <div className="card-head"><h3>Critères</h3></div>
            <div>
              <div className="hbars">
                {result.parts.map(([label, v]) => (
                  <div key={label} className="hbar" tabIndex={0} title={`${label} : ${v} sur 100`}>
                    <span>{label}</span><span className="t"><i style={{ '--w': `${v}%` } as CSSProperties} /></span><b className="num">{v}</b>
                  </div>
                ))}
              </div>
            </div>
          </section>
          <CvAssistant cvId={doc.id} cv={cv} simulated={simulated} flush={flush} onChange={(content) => change({ ...value, content })} />
          <section className="glass rise" style={{ '--d': '.2s' } as CSSProperties}>
            <div className="card-head"><h3>Conseils</h3><span className="muted small">par règles</span></div>
            <div className="sugg">
              {tips.map((t) => (<article key={t.id} className="inner"><h4>{t.title}</h4><p style={{ margin: 0 }}>{t.text}</p></article>))}
              {!tips.length && (<article className="inner"><h4>Rien à signaler</h4><p style={{ margin: 0 }}>Relisez le CV : chaque formulation doit rester vraie.</p></article>)}
            </div>
          </section>
        </div>
      </div>

      {dialog === 'export' && (
        <Modal title="Exporter le CV" onClose={() => setDialog(null)}>
          <p className="muted small">Le PDF reprend exactement l’aperçu. Le fichier Word est modifiable, avec une mise en page plus simple sur une colonne.</p>
          <div className="wrapline mt">
            {formats.map(([format, label], i) => (
              <button key={format} className={`btn ${i ? 'btn-ghost' : 'btn-primary'}`} type="button" disabled={exporting} onClick={() => exportAs(format)}>{label}</button>
            ))}
          </div>
          {exporting && <p className="small muted mt" role="status">Préparation du fichier…</p>}
        </Modal>
      )}
      {dialog === 'versions' && <VersionsModal id={doc.id} flush={flush} onClose={() => setDialog(null)} onRestored={(fresh) => { adopt(fresh); setDialog(null); toast('Version restaurée.'); }} />}
      {dialog === 'model' && choice && !recovered && (
        <Modal title={`Modèle ${MODEL_NAMES[choice.model]}`} onClose={settle}>
          <p className="muted">Appliquer ce modèle à « {doc.name} », ou commencer un nouveau CV ?</p>
          <div className="wrapline mt">
            <button className="btn btn-primary" type="button" onClick={() => { change({ ...value, ...choice }); settle(); }}>Appliquer à ce CV</button>
            <button className="btn btn-ghost" type="button" onClick={() => onCreate(choice)}>Créer un nouveau CV</button>
          </div>
        </Modal>
      )}
      {recovered && (
        <Modal title="Modifications non enregistrées" onClose={() => recover(false)}>
          <p className="muted">Des changements faits sur cet appareil n’ont pas été enregistrés (onglet fermé ou réseau coupé).</p>
          <div className="wrapline mt">
            <button className="btn btn-primary" type="button" onClick={() => recover(true)}>Les reprendre</button>
            <button className="btn btn-ghost" type="button" onClick={() => recover(false)}>Les abandonner</button>
          </div>
        </Modal>
      )}
      {state === 'conflict' && (
        <Modal title="Ce CV a été modifié ailleurs" onClose={() => resolve(false)}>
          <p className="muted">Un autre onglet ou appareil l’a enregistré depuis que vous l’avez ouvert.</p>
          <div className="wrapline mt">
            <button className="btn btn-primary" type="button" onClick={() => resolve(false)}>Afficher la version enregistrée</button>
            <button className="btn btn-ghost" type="button" onClick={() => resolve(true)}>Garder ma version</button>
          </div>
        </Modal>
      )}
    </AppShell>
  );
}
