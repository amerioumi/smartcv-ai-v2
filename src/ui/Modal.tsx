'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

export function Modal({ title, wide, onClose, children }: { title: string; wide?: boolean; onClose: () => void; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []); // eslint-disable-line react-hooks/set-state-in-effect -- le portail n'existe qu'au navigateur
  useEffect(() => {
    if (mounted && ref.current && !ref.current.open) ref.current.showModal();
  }, [mounted]);
  if (!mounted) return null;
  return createPortal(
    <dialog ref={ref} className={`modal glass${wide ? ' wide' : ''}`} onClose={onClose} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="row-between" style={{ marginBottom: 14 }}>
        <h2 style={{ fontSize: 18 }}>{title}</h2>
        <button className="btn btn-ghost btn-sm" type="button" onClick={() => ref.current?.close()}>Fermer</button>
      </div>
      {children}
    </dialog>,
    document.body,
  );
}
