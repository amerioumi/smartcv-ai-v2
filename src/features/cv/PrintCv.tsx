'use client';

import { useCallback, useState } from 'react';
import { CvPages } from './CvPages';
import { layoutOf, type Cv, type Model } from './model';

/* Page lue par le générateur de PDF : les feuilles seules, à taille réelle. */
export function PrintCv({ cv, model, accent, photo }: { cv: Cv; model: Model; accent: string; photo?: string }) {
  const [ready, setReady] = useState(false);
  /* Le PDF n'est produit qu'une fois la photo décodée. */
  const onReady = useCallback(() => {
    void Promise.all([...document.images].map((image) => image.decode().catch(() => undefined))).then(() => requestAnimationFrame(() => setReady(true)));
  }, []);
  return (
    <div className="print-root" data-ready={ready ? '' : undefined}>
      <CvPages cv={cv} accent={accent} photo={photo} {...layoutOf(model)} onReady={onReady} frame={(sheet) => <div className="print-page">{sheet}</div>} />
    </div>
  );
}
