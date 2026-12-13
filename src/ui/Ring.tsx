'use client';

import { useEffect, useState, type CSSProperties } from 'react';

type Props = { value: number; size?: number; stroke?: number; label?: string; suffix?: string };

/* Anneau de score : il se remplit à l'arrivée et à chaque changement. */
export function Ring({ value, size = 150, stroke = 10, label = '', suffix = '' }: Props) {
  const width = (stroke * 100) / size;
  const radius = 50 - width / 2;
  const circumference = 2 * Math.PI * radius;
  const [drawn, setDrawn] = useState<number | null>(null);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setDrawn(value));
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <div className="ring" role="img" aria-label={`${label || 'Score'} : ${value} sur 100`} style={{ '--size': `${size}px` } as CSSProperties}>
      <svg viewBox="0 0 100 100">
        <circle className="track" cx="50" cy="50" r={radius} strokeWidth={width} />
        <circle className="value" cx="50" cy="50" r={radius} strokeWidth={width} strokeDasharray={circumference} strokeDashoffset={drawn === null ? circumference : circumference * (1 - drawn / 100)} />
      </svg>
      <div className="ring-label">
        <b className="num">{value}{suffix}</b>
        <span>{label}</span>
      </div>
    </div>
  );
}
