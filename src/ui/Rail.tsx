'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { useLens } from './Lens';

/* Icônes duotones du rail : un aplat translucide et un trait. */
const ICONS = {
  home: ['M6 11v8h12v-8l-6-5z', 'M3.500 11.500 12 4.500l8.500 7M6 10.500V19a1 1 0 0 0 1 1h10a1 1 0 0 0 1-1v-8.500M10 20v-5h4v5'],
  cv: ['M6 4h9l3 3v13H6z', 'M7 3h8l4 4v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1M9.500 9.500h5M9.500 13h5M9.500 16.500h3'],
  ats: ['M12 5a7 7 0 1 0 0 14 7 7 0 0 0 0-14', 'M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8.500 12.500l2.500 2.500 4.500-5'],
  mail: ['M4 7h16l-8 6z', 'M5 5.500h14a1.500 1.500 0 0 1 1.500 1.500v10a1.500 1.500 0 0 1-1.500 1.500H5A1.500 1.500 0 0 1 3.500 17V7A1.500 1.500 0 0 1 5 5.500M4 7l8 6 8-6'],
  docs: ['M12 3 3.500 7.500 12 12l8.500-4.500z', 'M12 3 3.500 7.500 12 12l8.500-4.500zM3.500 12 12 16.500l8.500-4.500M3.500 16.500 12 21l8.500-4.500'],
  user: ['M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8', 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8M4.500 20c1-3.500 4-5.500 7.500-5.500s6.500 2 7.500 5.500'],
  adapt: ['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8', 'M20 12a8 8 0 1 1-8-8M16 12a4 4 0 1 1-4-4M12 12l8-8M16 4h4v4'],
  jobs: ['M4 8h16v11H4z', 'M5 8h14a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1M9 8V6a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2M4 13h16'],
  mic: ['M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0z', 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM5.500 11a6.500 6.500 0 0 0 13 0M12 17.500V21M9 21h6'],
  grid: ['M4 4h7v9H4zM13 11h7v9h-7z', 'M4 4h7v9H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 16h7v4H4z'],
  more: ['M5 5h14v14H5z', 'M6 12h.010M12 12h.010M18 12h.010'],
} as const;

/* [icône, libellé, page, visible dans la barre mobile] */
export const NAV = [
  ['home', 'Tableau de bord', '/tableau-de-bord', true],
  ['cv', 'Créateur de CV', '/createur', true],
  ['docs', 'Mes documents', '/documents', true],
  ['ats', 'Analyse ATS', '/analyse-ats', true],
  ['adapt', 'Adaptation à une offre', '/adaptation', false],
  ['mail', 'Lettres', '/lettres', false],
  ['jobs', 'Candidatures', '/candidatures', false],
  ['mic', 'Entretiens', '/entretiens', false],
  ['grid', 'Modèles', '/modeles', false],
  ['user', 'Profil et paramètres', '/profil', false],
] as const;

function Svg({ name }: { name: keyof typeof ICONS }) {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <path className="fill" d={ICONS[name][0]} />
      <path d={ICONS[name][1]} />
    </svg>
  );
}

function RailMark() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true">
      <rect x="3" y="2" width="17" height="22" rx="5" fill="#2f7bff" opacity=".9" />
      <rect x="9" y="6" width="16" height="20" rx="5" fill="rgba(255,255,255,.3)" stroke="var(--text)" strokeWidth="1.2" />
      <path d="M13 13h8M13 17h8M13 21h5" stroke="var(--text)" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/* Sur mobile : toutes les pages dans un panneau. */
function Sheet({ current, onClose }: { current: string; onClose: () => void }) {
  return createPortal(
    <dialog ref={(d) => { if (d && !d.open) d.showModal(); }} className="modal glass" onClose={onClose} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="row-between"><h3>Toutes les pages</h3><button className="btn btn-ghost btn-sm" type="button" onClick={onClose}>Fermer</button></div>
      <nav className="sheet-nav">
        {NAV.map(([name, label, href]) => (
          <Link key={href} className="inner" href={href} onClick={onClose} aria-current={href === current ? 'page' : undefined}><Svg name={name} />{label}</Link>
        ))}
      </nav>
    </dialog>,
    document.body,
  );
}

export function Rail() {
  const current = usePathname();
  const ref = useLens<HTMLElement>();
  const [open, setOpen] = useState(false);
  return (
    <nav ref={ref} className="rail glass lens" aria-label="Navigation principale">
      <Link className="home-mark" href="/" aria-label="Accueil SmartCV AI"><span className="brand" data-mark=""><RailMark /></span><span className="lbl">SmartCV AI</span></Link>
      {NAV.map(([name, label, href, mobile]) => (
        <Link key={href} href={href} aria-label={label} className={mobile ? undefined : 'extra'} aria-current={href === current ? 'page' : undefined}><Svg name={name} /><span className="lbl">{label}</span></Link>
      ))}
      <button className="more" type="button" aria-label="Plus de pages" onClick={() => setOpen(true)}><Svg name="more" /></button>
      {open && <Sheet current={current} onClose={() => setOpen(false)} />}
    </nav>
  );
}
