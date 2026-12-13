/* Icônes et logo repris des maquettes. */
const PATHS = {
  home: 'M4 11 12 4l8 7M6 10v10h12V10',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13 7l4 4',
  file: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  target: 'M12 3a9 9 0 1 0 9 9M12 8a4 4 0 1 0 4 4M12 12l8-8',
  mail: 'M3 6h18v12H3zM3 7l9 6 9-6',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c1-4 4-6 8-6s7 2 8 6',
  upload: 'M12 16V4M7 9l5-5 5 5M4 16v4h16v-4',
  scan: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M3 12h18',
  check: 'M5 12.5 10 17 19 7',
  alert: 'M12 4 3 20h18zM12 10v4M12 17v.5',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  down: 'M12 4v12M7 11l5 5 5-5M5 20h14',
  chev: 'M7 10l5 5 5-5',
  sun: 'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8M12 2v2M12 20v2M4 12H2M22 12h-2M5 5l1.5 1.5M17.500 17.5 19 19M19 5l-1.500 1.5M6.500 17.5 5 19',
  moon: 'M20 14.500A8 8 0 0 1 9.500 4 8 8 0 1 0 20 14.500',
  layers: 'M12 3 3 8l9 5 9-5zM3 13l9 5 9-5',
  bell: 'M6 16V11a6 6 0 0 1 12 0v5l2 2H4zM10 21h4',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M16 16l5 5',
  wand: 'M4 20 15 9M14 4v3M19 9h3M18 5l2-2M19 14v2',
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = '' }: { name: IconName; className?: string }) {
  return (
    <svg className={`icon ${className}`.trim()} viewBox="0 0 24 24" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}

/* L'icône dans son enveloppe, comme dans les maquettes : la hauteur de ligne en dépend. */
export function IconSpan({ name, className }: { name: IconName; className?: string }) {
  return (
    <span className={className} data-icon={name}>
      <Icon name={name} />
    </span>
  );
}

export function Logo() {
  return (
    <svg viewBox="0 0 28 28" aria-hidden="true">
      <rect x="3" y="2" width="17" height="22" rx="5" fill="var(--accent)" opacity=".85" />
      <rect x="9" y="6" width="16" height="20" rx="5" fill="rgba(255,255,255,.28)" stroke="var(--silver)" strokeWidth="1.2" />
      <path d="M13 13h8M13 17h8M13 21h5" stroke="var(--silver)" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
