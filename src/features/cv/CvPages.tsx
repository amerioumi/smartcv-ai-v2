'use client';

/* Toutes les pages d'un CV. La même répartition sert à l'aperçu et au PDF. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { CvPaper } from './CvPaper';
import { mergeColumns, paginate, type Block } from './paginate';
import type { Cv, Template, Variant } from './model';

type Props = {
  cv: Cv; template: Template; accent: string; variant?: Variant; photo?: string;
  /* Habillage d'une page : mise à l'échelle à l'écran, page imprimée à l'export. */
  frame: (sheet: React.ReactNode, index: number, total: number) => React.ReactNode;
  onReady?: (pages: number) => void;
};

function measure(sheet: HTMLElement): string[][] {
  const top = sheet.getBoundingClientRect().top;
  const columns = sheet.classList.contains('t-lateral') ? [...sheet.children] as HTMLElement[] : [sheet];
  return mergeColumns(columns.map((column) => {
    const blocks = new Map<string, Block>();
    column.querySelectorAll<HTMLElement>('[data-u]').forEach((el) => {
      const key = el.dataset.u!;
      /* L'en-tête n'a pas de boîte propre (display:contents) : ce sont ses enfants qu'on mesure. */
      const rects = getComputedStyle(el).display === 'contents' ? [...el.children].map((c) => c.getBoundingClientRect()) : [el.getBoundingClientRect()];
      for (const r of rects) {
        const block = blocks.get(key);
        if (block) { block.top = Math.min(block.top, r.top - top); block.bottom = Math.max(block.bottom, r.bottom - top); }
        else blocks.set(key, { key, top: r.top - top, bottom: r.bottom - top });
      }
    });
    const style = getComputedStyle(column);
    return paginate([...blocks.values()], parseFloat(style.paddingTop), parseFloat(style.paddingBottom));
  }));
}

export function CvPages({ frame, onReady, ...paper }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const [pages, setPages] = useState<string[][]>([[]]);
  const [fonts, setFonts] = useState(false);
  useEffect(() => { let live = true; void document.fonts.ready.then(() => { if (live) setFonts(true); }); return () => { live = false; }; }, []);

  useLayoutEffect(() => {
    const next = measure(ref.current!.firstElementChild as HTMLElement);
    setPages((current) => (JSON.stringify(current) === JSON.stringify(next) ? current : next));
  }, [paper.cv, paper.template, paper.variant, paper.photo, fonts]);

  const total = pages.length;
  useEffect(() => { if (fonts) onReady?.(total); }, [fonts, total, pages, onReady]);

  return (
    <>
      <div className="cv-measure" aria-hidden="true" ref={ref}><CvPaper {...paper} /></div>
      {pages.map((keys, i) => (
        /* Une seule page : le gabarit complet, sans filtrage. */
        <div key={i} style={{ display: 'contents' }}>{frame(<CvPaper {...paper} page={total > 1 ? new Set(keys) : undefined} />, i, total)}</div>
      ))}
    </>
  );
}

/* La feuille A4 à l'écran, à l'échelle de la largeur disponible. */
export function Fit({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const apply = (width: number) => el.style.setProperty('--k', String(width / 794));
    apply(el.clientWidth);
    const observer = new ResizeObserver(([entry]) => apply(entry!.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return <div ref={ref} className="cv-fit">{children}</div>;
}
