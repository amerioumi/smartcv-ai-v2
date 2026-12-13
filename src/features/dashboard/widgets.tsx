'use client';

/* Listes partagées entre le tableau de bord et la page d'accueil. */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { CSSProperties } from 'react';
import { breakdown, docs, pipeline, recos } from '@/features/demo/data';
import { Icon } from '@/ui/icons';

export const Breakdown = () => (
  <div className="hbars">
    {breakdown.map(([label, value]) => (
      <div key={label} className="hbar" tabIndex={0} title={`${label} : ${value} sur 100`}>
        <span>{label}</span><span className="t"><i style={{ '--w': `${value}%` } as CSSProperties} /></span><b className="num">{value}</b>
      </div>
    ))}
  </div>
);

export function Pipeline() {
  const max = Math.max(...pipeline.map((p) => p[1]));
  return (
    <div className="pipeline">
      {pipeline.map(([label, value]) => (
        <div key={label} className="pipe" tabIndex={0} title={`${label} : ${value} candidature(s)`}>
          <b className="num">{value}</b><i style={{ '--h': `${(value / max) * 90}px` } as CSSProperties} />{label}
        </div>
      ))}
    </div>
  );
}

export const Recos = () => (
  <ul className="list">
    {recos.map((r) => (
      <li key={r.title} className="row">
        <span className={`chip ${r.kind}`}><Icon name={r.kind === 'good' ? 'check' : 'alert'} />{r.kind === 'good' ? 'Acquis' : 'À faire'}</span>
        <span className="grow"><b style={{ whiteSpace: 'normal' }}>{r.title}</b><span>{r.text}</span></span>
      </li>
    ))}
  </ul>
);

export const Docs = () => (
  <ul className="list">
    {docs.map((d) => (
      <li key={d.name}>
        <Link className="row" href="/createur">
          <span className="tile-ico"><Icon name={d.icon} /></span>
          <span className="grow"><b>{d.name}</b><span>{d.meta}</span></span>
          {d.score ? <span className="chip num">ATS {d.score}</span> : <span className="chip">Lettre</span>}
        </Link>
      </li>
    ))}
  </ul>
);

export function Actions() {
  const router = useRouter();
  const items = [
    ['upload', 'Importer un CV', '/documents#import'],
    ['target', 'Adapter à une offre', '/adaptation'],
    ['mail', 'Écrire une lettre', '/lettres'],
  ] as const;
  return (
    <div className="actions">
      <Link className="action inner" href="/createur"><span className="tile-ico"><Icon name="plus" /></span>Créer un CV</Link>
      {items.map(([icon, label, href]) => (
        <button key={href} className="action inner" type="button" onClick={() => router.push(href)}><span className="tile-ico"><Icon name={icon} /></span>{label}</button>
      ))}
    </div>
  );
}
