'use client';

import { useCallback, useState } from 'react';
import { CvPages } from './CvPages';
import { layoutOf, type Cv, type Model } from './model';

/* Page lue par le générateur de PDF : les feuilles seules, à taille réelle. */
export function PrintCv({ cv, model, accent }: { cv: Cv; model: Model; accent: string }) {
  const [ready, setReady] = useState(false);
  const onReady = useCallback(() => requestAnimationFrame(() => setReady(true)), []);
  return (
    <div className="print-root" data-ready={ready ? '' : undefined}>
      <CvPages cv={cv} accent={accent} {...layoutOf(model)} onReady={onReady} frame={(sheet) => <div className="print-page">{sheet}</div>} />
    </div>
  );
}
