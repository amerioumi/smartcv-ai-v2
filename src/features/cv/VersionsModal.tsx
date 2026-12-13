'use client';

import { useEffect, useState } from 'react';
import { Modal } from '@/ui/Modal';
import { listVersions, restoreVersion } from './actions';
import type { CvDoc } from './store';
import { ago } from './time';

type Version = { id: number; createdAt: string; title: string; experiences: number };

export function VersionsModal({ id, flush, onRestored, onClose }: { id: string; flush: () => Promise<boolean>; onRestored: (doc: CvDoc) => void; onClose: () => void }) {
  const [versions, setVersions] = useState<Version[] | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    void flush().then(() => listVersions(id)).then((reply) => {
      if (!live) return;
      if (reply.ok) setVersions(reply.data); else setError(reply.error);
    }).catch(() => { if (live) setError('Connexion impossible : vérifiez votre réseau.'); });
    return () => { live = false; };
  }, [id, flush]);

  async function restore(versionId: number) {
    await flush();
    const reply = await restoreVersion(id, versionId);
    if (reply.ok) onRestored(reply.data); else setError(reply.error);
  }

  return (
    <Modal title="Versions précédentes" onClose={onClose}>
      <p className="muted small">Une copie est gardée au plus toutes les dix minutes pendant que vous modifiez le CV, et avant chaque restauration. Les vingt dernières sont conservées.</p>
      {error && <p className="error" role="alert">{error}</p>}
      {!versions && !error && <p className="muted mt">Chargement…</p>}
      {versions && !versions.length && <p className="muted mt">Aucune version précédente pour l’instant.</p>}
      {versions && versions.length > 0 && (
        <ul className="list mt">
          {versions.map((v) => (
            <li key={v.id} className="row">
              <span className="grow"><b>{v.title || 'Sans poste visé'}</b><span>Enregistrée {ago(v.createdAt)} · {v.experiences} expérience(s)</span></span>
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => restore(v.id)}>Restaurer</button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
