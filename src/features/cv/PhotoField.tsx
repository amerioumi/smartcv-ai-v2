'use client';

/* La photo du CV, dans la section « Identité » : ajouter, recadrer, remplacer, masquer, supprimer.
   Chaque action est enregistrée tout de suite ; la photo n'entre pas dans l'historique des versions. */
import { useEffect, useRef, useState, type ChangeEvent, type KeyboardEvent, type PointerEvent } from 'react';
import { useApp } from '@/ui/AppProvider';
import { Icon } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { clampCrop, cropRect, DEFAULT_CROP, PHOTO, photoUrl, sourceUrl, type Crop, type CvPhoto, type Shape } from './photo';

type Props = { cvId: string; photo: CvPhoto | null; shape: Shape; onChange: (photo: CvPhoto | null) => void };
/* `file` : un nouvel envoi ; sans lui, on recadre la photo déjà enregistrée. */
type Cropping = { src: string; file?: File; initial: Crop };

async function send<T>(cvId: string, init: RequestInit): Promise<{ ok: true; data: T } | { ok: false; error: string }> {
  try {
    const response = await fetch(`/api/cv/${cvId}/photo`, init);
    return await response.json();
  } catch {
    return { ok: false, error: 'Connexion impossible. La photo n’a pas été modifiée.' };
  }
}

const json = (body: unknown): RequestInit => ({ method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });

export function PhotoField({ cvId, photo, shape, onChange }: Props) {
  const { toast } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [cropping, setCropping] = useState<Cropping | null>(null);
  const [removing, setRemoving] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  /* L'adresse temporaire de l'image choisie est libérée dès que la fenêtre se ferme. */
  useEffect(() => () => { if (cropping?.file) URL.revokeObjectURL(cropping.src); }, [cropping]);

  function pick(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!(PHOTO.types as readonly string[]).includes(file.type)) return setError('Format non accepté. Choisissez une image JPEG, PNG ou WebP.');
    if (file.size > PHOTO.maxBytes) return setError('Image trop lourde : 8 Mo au maximum.');
    setError('');
    setCropping({ src: URL.createObjectURL(file), file, initial: DEFAULT_CROP });
  }

  async function confirm(crop: Crop) {
    if (!cropping) return;
    setBusy(true);
    let init: RequestInit;
    if (cropping.file) {
      const body = new FormData();
      body.set('file', cropping.file);
      for (const [key, value] of Object.entries(crop)) body.set(key, String(value));
      init = { method: 'POST', body };
    } else init = json({ crop });
    const reply = await send<CvPhoto>(cvId, init);
    setBusy(false);
    setCropping(null);
    if (!reply.ok) return setError(reply.error);
    onChange(reply.data);
    toast('Photo enregistrée.');
  }

  async function show(shown: boolean) {
    const before = photo!;
    /* La case répond tout de suite ; elle revient à son état précédent si le serveur refuse. */
    onChange({ ...before, shown });
    setBusy(true);
    const reply = await send<CvPhoto>(cvId, json({ shown }));
    setBusy(false);
    if (!reply.ok) { onChange(before); return setError(reply.error); }
    setError('');
    onChange(reply.data);
  }

  async function remove() {
    setBusy(true);
    const reply = await send<null>(cvId, { method: 'DELETE' });
    setBusy(false);
    setRemoving(false);
    if (!reply.ok) return setError(reply.error);
    setError('');
    onChange(null);
    toast('Photo supprimée.');
  }

  return (
    <div className="photo-field">
      <div className="photo-thumb">
        {/* eslint-disable-next-line @next/next/no-img-element -- image privée, déjà à la bonne taille */}
        {photo ? <img src={photoUrl(cvId, photo.rev)} alt="Votre photo" /> : <Icon name="user" />}
      </div>
      <div className="photo-body">
        <b>Photo <span className="muted small">facultative</span></b>
        <span className="muted small">JPEG, PNG ou WebP, 8 Mo au maximum. Pour un logiciel de recrutement (ATS), mieux vaut un CV sans photo.</span>
        <div className="wrapline">
          <button className="btn btn-ghost btn-sm" type="button" disabled={busy} onClick={() => input.current?.click()}>{photo ? 'Remplacer' : 'Ajouter une photo'}</button>
          {photo && <button className="btn btn-ghost btn-sm" type="button" disabled={busy} onClick={() => setCropping({ src: sourceUrl(cvId, photo.rev), initial: photo })}>Recadrer</button>}
          {photo && <button className="btn btn-ghost btn-sm" type="button" disabled={busy} onClick={() => setRemoving(true)}>Supprimer</button>}
        </div>
        {photo && (
          <label className="check-line"><input type="checkbox" checked={photo.shown} disabled={busy} onChange={(e) => show(e.target.checked)} />Afficher sur ce CV</label>
        )}
        {error && <p className="error" role="alert">{error}</p>}
      </div>
      <input ref={input} type="file" accept={PHOTO.types.join(',')} hidden onChange={pick} aria-label="Choisir une photo" />

      {cropping && <Cropper src={cropping.src} initial={cropping.initial} shape={shape} busy={busy} onCancel={() => setCropping(null)} onConfirm={confirm} />}
      {removing && (
        <Modal title="Supprimer la photo ?" onClose={() => setRemoving(false)}>
          <p className="muted">Elle sera effacée définitivement de ce CV. Pour la retirer seulement des exports, décochez « Afficher sur ce CV ».</p>
          <div className="wrapline mt">
            <button className="btn btn-primary" type="button" disabled={busy} onClick={remove}>Supprimer la photo</button>
            <button className="btn btn-ghost" type="button" onClick={() => setRemoving(false)}>Annuler</button>
          </div>
        </Modal>
      )}
    </div>
  );
}

type CropperProps = { src: string; initial: Crop; shape: Shape; busy: boolean; onCancel: () => void; onConfirm: (crop: Crop) => void };

/* Le cadre est toujours carré ; le repère montre ce que la forme du modèle en garde. */
function Cropper({ src, initial, shape, busy, onCancel, onConfirm }: CropperProps) {
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);
  const [crop, setCrop] = useState(initial);
  const [problem, setProblem] = useState('');
  const last = useRef<{ x: number; y: number } | null>(null);
  const rect = size && cropRect(size.width, size.height, crop);

  const update = (next: Partial<Crop>) => { if (size) setCrop((c) => clampCrop(size.width, size.height, { ...c, ...next })); };
  /* Déplacement exprimé en fraction du cadre : l'image suit le doigt ou la souris. */
  const move = (dx: number, dy: number) => {
    if (!size) return;
    setCrop((c) => {
      const side = Math.min(size.width, size.height) / c.zoom;
      return clampCrop(size.width, size.height, { ...c, cx: c.cx - (dx * side) / size.width, cy: c.cy - (dy * side) / size.height });
    });
  };
  function drag(event: PointerEvent<HTMLDivElement>) {
    if (!last.current) return;
    const width = event.currentTarget.clientWidth;
    move((event.clientX - last.current.x) / width, (event.clientY - last.current.y) / width);
    last.current = { x: event.clientX, y: event.clientY };
  }
  function keys(event: KeyboardEvent) {
    const step = { ArrowLeft: [0.02, 0], ArrowRight: [-0.02, 0], ArrowUp: [0, 0.02], ArrowDown: [0, -0.02] }[event.key];
    if (!step) return;
    event.preventDefault();
    move(step[0]!, step[1]!);
  }

  return (
    <Modal title="Cadrer la photo" onClose={onCancel}>
      <div
        className="crop-box" tabIndex={0} role="group" aria-label="Cadre de la photo : glissez l’image ou utilisez les flèches"
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = { x: e.clientX, y: e.clientY }; }}
        onPointerMove={drag} onPointerUp={() => { last.current = null; }} onPointerCancel={() => { last.current = null; }} onKeyDown={keys}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- aperçu local du fichier choisi */}
        <img
          src={src} alt="Image à cadrer" draggable={false}
          style={rect && size ? { width: `${(size.width / rect.size) * 100}%`, left: `${(-rect.left / rect.size) * 100}%`, top: `${(-rect.top / rect.size) * 100}%` } : { visibility: 'hidden' }}
          onLoad={(e) => {
            const { naturalWidth: width, naturalHeight: height } = e.currentTarget;
            if (Math.min(width, height) < PHOTO.minSide) return setProblem(`Image trop petite : ${PHOTO.minSide} pixels de côté au minimum.`);
            setSize({ width, height });
            setCrop(clampCrop(width, height, initial));
          }}
          onError={() => setProblem('Cette image est illisible.')}
        />
        <span className={`crop-guide ${shape}`} aria-hidden="true" />
      </div>
      {problem && <p className="error mt" role="alert">{problem}</p>}
      <label className="field mt">
        Agrandissement
        <input type="range" min={1} max={PHOTO.maxZoom} step={0.01} value={crop.zoom} disabled={!size} onChange={(e) => update({ zoom: Number(e.target.value) })} />
      </label>
      <div className="wrapline mt">
        <button className="btn btn-primary" type="button" disabled={!size || busy} onClick={() => onConfirm(crop)}>{busy ? 'Enregistrement…' : 'Utiliser ce cadrage'}</button>
        <button className="btn btn-ghost" type="button" onClick={onCancel}>Annuler</button>
      </div>
    </Modal>
  );
}
