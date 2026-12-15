'use client';

import { useEffect, useRef, type HTMLAttributes } from 'react';

/* Réfraction « liquide » aux bords : carte de déplacement à la taille de l'élément.
   Seuls les navigateurs Chromium l'appliquent au décor ; les autres gardent le flou. */
const maps = new Map<string, string>();
let count = 0;

function displacement(w: number, h: number, radius: number, bezel: number): string {
  const key = `${w}x${h}x${radius}`;
  const cached = maps.get(key);
  if (cached) return cached;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext('2d', { willReadFrequently: true })!;
  const image = context.createImageData(w, h);
  const d = image.data;
  const r = Math.min(radius, w / 2, h / 2);
  /* Hors de la bordure (au-delà de max(rayon, biseau)) le déplacement est nul : on remplit d'un coup le gris neutre, puis on ne calcule que la bande. */
  new Uint32Array(d.buffer).fill(0xff808080);
  const band = Math.ceil(Math.max(r, bezel)) + 1;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      if (x === band && w - band > band && y >= band && y < h - band) { x = w - band - 1; continue; }
      const qx = Math.abs(x + 0.5 - w / 2) - (w / 2 - r);
      const qy = Math.abs(y + 0.5 - h / 2) - (h / 2 - r);
      let nx = 0, ny = 0, dist: number;
      if (qx > 0 && qy > 0) { const len = Math.hypot(qx, qy) || 1; nx = qx / len; ny = qy / len; dist = r - len; }
      else if (qx > qy) { nx = 1; dist = r - qx; }
      else { ny = 1; dist = r - qy; }
      const k = dist < bezel ? Math.pow(1 - Math.max(0, dist) / bezel, 2) : 0;
      const i = (y * w + x) * 4;
      d[i] = 128 - Math.sign(x + 0.5 - w / 2) * nx * k * 127;
      d[i + 1] = 128 - Math.sign(y + 0.5 - h / 2) * ny * k * 127;
      d[i + 2] = 128;
      d[i + 3] = 255;
    }
  context.putImageData(image, 0, 0);
  const url = canvas.toDataURL();
  /* Peu de tailles coexistent : on borne tout de même la mémoire. */
  if (maps.size > 24) maps.clear();
  maps.set(key, url);
  return url;
}

export function useLens<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !('chrome' in window)) return;
    const NS = 'http://www.w3.org/2000/svg';
    const id = `lens-${++count}`;
    const defs = document.createElementNS(NS, 'svg');
    defs.setAttribute('width', '0');
    defs.setAttribute('height', '0');
    defs.setAttribute('aria-hidden', 'true');
    defs.style.position = 'absolute';
    document.body.append(defs);
    let size = '';
    const observer = new ResizeObserver(() => {
      const w = el.offsetWidth, h = el.offsetHeight;
      if (!w || !h || size === `${w}x${h}`) return;
      size = `${w}x${h}`;
      const radius = parseFloat(getComputedStyle(el).borderTopLeftRadius) || 30;
      const filter = document.createElementNS(NS, 'filter');
      for (const [name, value] of Object.entries({ id, x: 0, y: 0, width: w, height: h, filterUnits: 'userSpaceOnUse', 'color-interpolation-filters': 'sRGB' }))
        filter.setAttribute(name, String(value));
      const source = document.createElementNS(NS, 'feImage');
      for (const [name, value] of Object.entries({ x: 0, y: 0, width: w, height: h, preserveAspectRatio: 'none', result: 'map' }))
        source.setAttribute(name, String(value));
      source.setAttribute('href', displacement(w, h, radius, 24));
      const map = document.createElementNS(NS, 'feDisplacementMap');
      for (const [name, value] of Object.entries({ in: 'SourceGraphic', in2: 'map', scale: 52, xChannelSelector: 'R', yChannelSelector: 'G' }))
        map.setAttribute(name, String(value));
      filter.append(source, map);
      defs.replaceChildren(filter);
      el.style.setProperty('--lens', `url(#${id})`);
      el.classList.add('lensed');
    });
    observer.observe(el);
    return () => {
      observer.disconnect();
      defs.remove();
      el.classList.remove('lensed');
    };
  }, []);
  return ref;
}

type LensProps = HTMLAttributes<HTMLElement> & { as?: 'div' | 'nav' | 'header' };

export function Lens({ as = 'div', ...props }: LensProps) {
  const ref = useLens<HTMLElement>();
  const Tag = as as 'div';
  return <Tag ref={ref as React.Ref<HTMLDivElement>} {...props} />;
}
