'use client';

/* Listes partagées entre le tableau de bord et la page d'accueil. */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { CSSProperties } from 'react';
import { breakdown, pipeline } from '@/features/demo/data';
import { Icon } from '@/ui/icons';

/* Sans `data` : l'illustration de la page d'accueil. */
export const Breakdown = ({ data = breakdown }: { data?: readonly (readonly [string, number])[] }) => (
  <div className="hbars">
    {data.map(([label, value]) => (
      <div key={label} className="hbar" tabIndex={0} title={`${label} : ${value} sur 100`}>
        <span>{label}</span><span className="t"><i style={{ '--w': `${value}%` } as CSSProperties} /></span><b className="num">{value}</b>
      </div>
    ))}
  </div>
);

/* Sans `data` : l'illustration de la page d'accueil ; sinon, l'entonnoir réel du compte. */
export function Pipeline({ data = pipeline }: { data?: readonly (readonly [string, number])[] }) {
  const max = Math.max(1, ...data.map((p) => p[1]));
  return (
    <div className="pipeline">
      {data.map(([label, value]) => (
        <div key={label} className="pipe" tabIndex={0} title={`${label} : ${value} candidature(s)`}>
          <b className="num">{value}</b><i style={{ '--h': `${(value / max) * 90}px` } as CSSProperties} />{label}
        </div>
      ))}
    </div>
  );
}

export type Reco = { kind: 'good' | 'warn'; title: string; text: string };

export const Recos = ({ items }: { items: readonly Reco[] }) => (
  <ul className="list">
    {items.map((r) => (
      <li key={r.title} className="row">
        <span className={`chip ${r.kind}`}><Icon name={r.kind === 'good' ? 'check' : 'alert'} />{r.kind === 'good' ? 'Acquis' : 'À faire'}</span>
        <span className="grow"><b style={{ whiteSpace: 'normal' }}>{r.title}</b><span>{r.text}</span></span>
      </li>
    ))}
  </ul>
);

export const RecentDocs = ({ docs: list }: { docs: { id: string; name: string; meta: string }[] }) => (
  <ul className="list">
    {list.map((d) => (
      <li key={d.id}>
        <Link className="row" href={`/createur?cv=${d.id}`}>
          <span className="tile-ico"><Icon name="file" /></span>
          <span className="grow"><b>{d.name}</b><span suppressHydrationWarning>{d.meta}</span></span>
          <span className="chip">CV</span>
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
      <Link className="action inner" href="/createur?nouveau=1"><span className="tile-ico"><Icon name="plus" /></span>Créer un CV</Link>
      {items.map(([icon, label, href]) => (
        <button key={href} className="action inner" type="button" onClick={() => router.push(href)}><span className="tile-ico"><Icon name={icon} /></span>{label}</button>
      ))}
    </div>
  );
}
