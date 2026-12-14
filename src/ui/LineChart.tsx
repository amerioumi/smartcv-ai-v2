'use client';

import { useEffect, useLayoutEffect, useRef, useState } from 'react';

export type Point = { l: string; v: number };

/* Courbe d'une seule série, avec réticule et infobulle. */
export function LineChart({ data, height = 200 }: { data: readonly Point[]; height?: number }) {
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [hover, setHover] = useState<number | null>(null);
  const [scale, setScale] = useState(1);

  useLayoutEffect(() => {
    const measure = () => setWidth(Math.max(280, host.current?.clientWidth ?? 280));
    measure();
  }, []);
  useEffect(() => {
    let last = innerWidth;
    let timer: ReturnType<typeof setTimeout>;
    const resize = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        if (innerWidth === last) return;
        last = innerWidth;
        setWidth(Math.max(280, host.current?.clientWidth ?? 280));
      }, 150);
    };
    addEventListener('resize', resize);
    return () => { removeEventListener('resize', resize); clearTimeout(timer); };
  }, []);

  const W = width, H = height;
  const m = { l: 28, r: 34, t: 14, b: 24 };
  /* L'échelle de la maquette (40 à 80), élargie si une note en sort. */
  const wide = data.some((d) => d.v < 40 || d.v > 80);
  const min = wide ? 0 : 40, max = wide ? 100 : 80;
  const last = data.length - 1;
  const x = (i: number) => m.l + (i * (W - m.l - m.r)) / Math.max(1, last);
  const y = (v: number) => m.t + ((max - v) / (max - min)) * (H - m.t - m.b);
  const line = data.map((d, i) => `${i ? 'L' : 'M'}${x(i)} ${y(d.v)}`).join('');
  const current = hover ?? last;
  const first = data[0]!, end = data[last]!, shown = data[current]!;

  return (
    <div className="chart" ref={host}>
      {W > 0 && (
        <>
          <svg
            viewBox={`0 0 ${W} ${H}`}
            role="img"
            aria-label={`Note de compatibilité, de ${first.v} à ${end.v}`}
            onPointerMove={(e) => {
              const box = e.currentTarget.getBoundingClientRect();
              const k = box.width / W;
              setScale(k);
              setHover(Math.max(0, Math.min(last, Math.round(((e.clientX - box.left) / k - m.l) / ((W - m.l - m.r) / Math.max(1, last))))));
            }}
            onPointerLeave={() => setHover(null)}
          >
            <defs>
              <linearGradient id="chart-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0" stopColor="var(--accent)" stopOpacity=".34" />
                <stop offset="1" stopColor="var(--accent)" stopOpacity="0" />
              </linearGradient>
            </defs>
            {[min, (min + max) / 2, max].map((v) => (
              <g key={v}>
                <line x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} stroke="var(--grid)" />
                <text x="0" y={y(v) + 4}>{v}</text>
              </g>
            ))}
            {data.map((d, i) => (W > 440 || i % 2 === 1 ? <text key={i} x={x(i)} y={H - 4} textAnchor="middle">{d.l}</text> : null))}
            <path d={`${line}L${x(last)} ${H - m.b}L${x(0)} ${H - m.b}Z`} fill="url(#chart-fill)" />
            <path d={line} fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinejoin="round" />
            <line className="cross" x1={x(current)} x2={x(current)} y1={m.t} y2={H - m.b} stroke="var(--silver)" strokeDasharray="3 3" opacity={hover === null ? 0 : 1} />
            <circle className="dot" r="5" cx={x(current)} cy={y(shown.v)} fill="var(--accent)" stroke="var(--solid)" strokeWidth="2" />
            <text x={x(last) + 10} y={y(end.v) + 4} style={{ fill: 'var(--text)', fontWeight: 700, fontSize: 13 }}>{end.v}</text>
          </svg>
          <div className={`tip${hover === null ? '' : ' on'}`} style={hover === null ? undefined : { left: x(current) * scale, top: y(shown.v) * scale }}>
            {hover !== null && (<><b className="num">{shown.v} / 100</b>{shown.l}</>)}
          </div>
          <details className="table">
            <summary>Voir les données</summary>
            <table className="data">
              <tbody>
                <tr><th>Analyse</th><th>Note</th></tr>
                {data.map((d, i) => (<tr key={i}><td>{d.l}</td><td>{d.v}</td></tr>))}
              </tbody>
            </table>
          </details>
        </>
      )}
    </div>
  );
}
