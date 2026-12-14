'use client';

/* La zone de dépôt. Le fichier est envoyé, lu, puis oublié : seuls les champs reconnus reviennent. */
import { useRef, useState, type DragEvent } from 'react';
import type { Report } from '@/features/ats/report';
import type { Cv } from '@/features/cv/model';
import { Icon } from '@/ui/icons';
import { FILE } from './types';

export type Imported = { name: string; kind: 'pdf' | 'docx'; cv: Cv; unplaced: string[]; warnings: string[]; report: Report; photo: string | null };

export function ImportPanel({ onRead }: { onRead: (data: Imported) => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [over, setOver] = useState(false);
  const [reading, setReading] = useState('');
  const [error, setError] = useState('');

  async function send(file: File | undefined) {
    if (!file || reading) return;
    if (!/\.(pdf|docx)$/i.test(file.name)) return setError('Format non accepté. Choisissez un fichier PDF ou Word (.docx).');
    if (file.size > FILE.maxBytes) return setError('Fichier trop lourd : 5 Mo au maximum.');
    setError('');
    setReading(file.name);
    const body = new FormData();
    body.set('file', file);
    try {
      const reply = await (await fetch('/api/import', { method: 'POST', body })).json();
      if (reply.ok) onRead(reply.data); else setError(reply.error);
    } catch {
      setError('Connexion impossible. Réessayez.');
    }
    setReading('');
  }
  const drop = (event: DragEvent) => { event.preventDefault(); setOver(false); void send(event.dataTransfer.files[0]); };

  return (
    <div>
      {reading ? (
        <div className="well" role="status"><b>{reading}</b><p className="small muted">Lecture du fichier… Un document numérisé peut demander une minute.</p></div>
      ) : (
        <button
          className={`drop${over ? ' over' : ''}`} type="button" style={{ width: '100%' }} onClick={() => input.current?.click()}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}
        >
          <Icon name="upload" className="big" /><b>Déposez votre CV ici</b><span className="small muted">ou cliquez pour choisir un fichier · 5 Mo maximum</span>
        </button>
      )}
      <input ref={input} type="file" accept={FILE.accept} hidden aria-label="Choisir un CV à importer" onChange={(e) => { void send(e.target.files?.[0]); e.target.value = ''; }} />
      {error && <p className="error mt" role="alert">{error}</p>}
      <p className="small muted mt">Le fichier n’est pas conservé. Vous vérifiez les champs avant que quoi que ce soit soit enregistré.</p>
    </div>
  );
}
