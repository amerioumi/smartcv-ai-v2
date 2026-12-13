'use client';

import { useApp } from './AppProvider';
import { Icon } from './icons';

/* Les deux réglages présents en tête de chaque barre d'outils. */
export function ToolButtons() {
  const { theme, opaque, setTheme, setOpaque } = useApp();
  const light = theme === 'light';
  return (
    <>
      <button className="iconbtn" data-opaque-btn="" aria-pressed={opaque} aria-label="Réduire la transparence" title="Réduire la transparence" onClick={() => setOpaque(!opaque)}>
        <Icon name="layers" />
      </button>
      <button className="iconbtn" data-theme-btn="" title="Mode clair ou sombre" aria-label={light ? 'Passer au mode sombre' : 'Passer au mode clair'} onClick={() => setTheme(light ? 'dark' : 'light')}>
        <Icon name={light ? 'moon' : 'sun'} />
      </button>
    </>
  );
}
