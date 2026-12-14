'use client';

/* Vérification d'un CV importé : tout est modifiable, et rien n'est enregistré avant « Créer ce CV ». */
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { createImportedCv } from '@/features/cv/actions';
import { CvPages, Fit } from '@/features/cv/CvPages';
import { Editor } from '@/features/cv/Editor';
import { LIMITS } from '@/features/cv/validation';
import { useApp } from '@/ui/AppProvider';
import { Modal } from '@/ui/Modal';
import { Ring } from '@/ui/Ring';
import { AppHeader, AppShell } from '@/ui/shells';
import type { Imported } from './ImportPanel';

export function ImportReview({ data, onCancel }: { data: Imported; onCancel: () => void }) {
  const router = useRouter();
  const { toast } = useApp();
  const [cv, setCv] = useState(data.cv);
  const [name, setName] = useState(data.name.replace(/\.(pdf|docx)$/i, '').slice(0, LIMITS.docName) || 'CV importé');
  const [view, setView] = useState<'edit' | 'preview'>('edit');
  const [raw, setRaw] = useState(false);
  const [busy, setBusy] = useState(false);
  /* La photo n'est reprise que si la personne le demande. */
  const [keepPhoto, setKeepPhoto] = useState(false);
  const photo = data.photo ? `data:image/jpeg;base64,${data.photo}` : null;
  const done = useRef(false);
  const issues = data.report.rules.filter((r) => r.group !== 'contenu' && r.status !== 'ok').sort((a, b) => b.weight - a.weight);

  useEffect(() => {
    /* Fermer l'onglet ferait perdre la vérification en cours. */
    const leaving = (event: BeforeUnloadEvent) => { if (!done.current) event.preventDefault(); };
    window.addEventListener('beforeunload', leaving);
    return () => window.removeEventListener('beforeunload', leaving);
  }, []);

  async function create() {
    if (!name.trim()) return toast('Donnez un nom à ce CV.');
    setBusy(true);
    const reply = await createImportedCv({ name, content: cv });
    if (!reply.ok) { setBusy(false); return toast(reply.error); }
    if (photo && keepPhoto) {
      try {
        const body = new FormData();
        /* Décodée ici : la politique de sécurité interdit de charger une adresse « data: » par fetch. */
        body.set('file', new Blob([Uint8Array.from(atob(data.photo!), (c) => c.charCodeAt(0))], { type: 'image/jpeg' }), 'photo.jpg');
        for (const [key, value] of [['cx', '0.5'], ['cy', '0.5'], ['zoom', '1']] as const) body.set(key, value);
        const sent = await (await fetch(`/api/cv/${reply.data.id}/photo`, { method: 'POST', body })).json();
        if (!sent.ok) toast(`Le CV est créé, sans la photo. ${sent.error}`);
      } catch {
        toast('Le CV est créé, mais la photo n’a pas pu être envoyée.');
      }
    }
    done.current = true;
    router.push(`/createur?cv=${reply.data.id}`);
  }

  return (
    <AppShell page="documents">
      <AppHeader title="Vérifier le CV importé" sub="Rien n’est encore enregistré" rise={false}>
        <button className="btn btn-ghost btn-sm" type="button" onClick={onCancel}>Abandonner</button>
        <button className="btn btn-primary btn-sm" type="button" disabled={busy} onClick={create}>Créer ce CV</button>
      </AppHeader>
      <div className="mtabs">
        <div className="seg glass">
          <button type="button" aria-pressed={view === 'edit'} onClick={() => setView('edit')}>Éditer</button>
          <button type="button" aria-pressed={view === 'preview'} onClick={() => setView('preview')}>Aperçu</button>
        </div>
      </div>
      <div className="creator" data-view={view}>
        <section className="pane-edit glass rise">
          <label className="field" style={{ padding: '4px 14px 12px' }}>Nom du document<input value={name} maxLength={LIMITS.docName} onChange={(e) => setName(e.target.value)} /></label>
          <Editor cv={cv} onChange={setCv} openAll photo={photo ? (
            <div className="photo-field">
              {/* eslint-disable-next-line @next/next/no-img-element -- image reçue en mémoire, pas encore enregistrée */}
              <div className="photo-thumb"><img src={photo} alt="Photo trouvée dans le fichier" /></div>
              <div className="photo-body">
                <b>Photo trouvée dans le fichier</b>
                <label className="check-line"><input type="checkbox" checked={keepPhoto} onChange={(e) => setKeepPhoto(e.target.checked)} />Reprendre cette photo sur le CV</label>
                <span className="muted small">Vous pourrez la recadrer ensuite. Sans accord, elle n’est pas enregistrée.</span>
              </div>
            </div>
          ) : <p className="small muted">Aucune photo n’a été reprise : vous pourrez en ajouter une ensuite.</p>} />
        </section>
        <section className="pane-preview">
          <div className="stage">
            <div className="cv-wrap">
              <div data-cv-live="">
                <CvPages cv={cv} template="colonne" accent="#1f5fd6" frame={(sheet) => (<div className="cv-page"><Fit>{sheet}</Fit></div>)} />
              </div>
            </div>
          </div>
        </section>
        <div className="pane-help">
          <section className="glass rise" aria-label="À vérifier">
            <div className="card-head"><h3>À vérifier</h3></div>
            <p className="muted small">Comparez chaque champ avec votre fichier : la reconnaissance peut se tromper.</p>
            {data.warnings.length > 0 && <ul className="plain mt">{data.warnings.map((w) => (<li key={w}>{w}</li>))}</ul>}
            <button className="btn btn-ghost btn-sm mt" type="button" onClick={() => setRaw(true)}>Voir le texte lu</button>
          </section>
          {data.unplaced.length > 0 && (
            <section className="glass rise" aria-label="Éléments non placés">
              <div className="card-head"><h3>Non placés</h3><span className="muted small">{data.unplaced.length}</span></div>
              <p className="muted small">Ces lignes ne sont pas dans le CV. Recopiez ce qui doit y figurer.</p>
              <ul className="plain mt">{data.unplaced.map((line, i) => (<li key={i}>{line}</li>))}</ul>
            </section>
          )}
          <section className="glass spot rise" aria-label="Fichier d’origine">
            <div className="score-line">
              <Ring value={data.report.technical} size={112} stroke={9} label="sur 100" />
              <div><b className="t">Fichier d’origine</b><span className="muted small">Compatibilité technique estimée du fichier envoyé.</span></div>
            </div>
            {issues.length > 0 && <ul className="plain mt">{issues.slice(0, 4).map((r) => (<li key={r.id}><b>{r.title} :</b> {r.detail}</li>))}</ul>}
          </section>
        </div>
      </div>
      {raw && (<Modal title="Texte lu dans le fichier" wide onClose={() => setRaw(false)}><div className="well raw">{data.report.text}</div></Modal>)}
    </AppShell>
  );
}
