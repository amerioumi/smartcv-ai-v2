'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { savePreferences } from '@/features/account/actions';
import { OPAQUE_COOKIE, THEME_COOKIE, type Theme } from '@/lib/preferences';

type AppState = {
  theme: Theme;
  opaque: boolean;
  setTheme: (theme: Theme) => void;
  setOpaque: (opaque: boolean) => void;
  toast: (message: string) => void;
};

const AppContext = createContext<AppState | null>(null);

export function useApp(): AppState {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp doit être utilisé sous AppProvider.');
  return value;
}

const remember = (name: string, value: string) => {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
};

export function AppProvider({ initialTheme, initialOpaque, children }: { initialTheme: Theme; initialOpaque: boolean; children: ReactNode }) {
  const [theme, setThemeState] = useState(initialTheme);
  const [opaque, setOpaqueState] = useState(initialOpaque);
  const [message, setMessage] = useState<{ text: string; on: boolean } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);

  const setTheme = useCallback((next: Theme) => {
    setThemeState(next);
    document.documentElement.dataset.theme = next;
    remember(THEME_COOKIE, next);
    /* Sur un compte connecté, le choix suit la personne d'un appareil à l'autre. */
    void savePreferences({ theme: next }).catch(() => {});
  }, []);

  const setOpaque = useCallback((next: boolean) => {
    setOpaqueState(next);
    document.documentElement.classList.toggle('opaque', next);
    remember(OPAQUE_COOKIE, next ? '1' : '0');
    void savePreferences({ opaque: next }).catch(() => {});
  }, []);

  const toast = useCallback((text: string) => {
    setMessage({ text, on: false });
    requestAnimationFrame(() => setMessage({ text, on: true }));
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMessage({ text, on: false }), 2400);
  }, []);

  useEffect(() => {
    const offline = () => toast('Connexion internet perdue.');
    const online = () => toast('Connexion rétablie.');
    window.addEventListener('offline', offline);
    window.addEventListener('online', online);
    return () => { window.removeEventListener('offline', offline); window.removeEventListener('online', online); };
  }, [toast]);

  /* Parallaxe douce et lumière qui suit le curseur. */
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    let frame = 0;
    const move = (e: PointerEvent) => {
      if (frame) return;
      frame = requestAnimationFrame(() => {
        frame = 0;
        const style = document.documentElement.style;
        style.setProperty('--px', (e.clientX / innerWidth - 0.5).toFixed(3));
        style.setProperty('--py', (e.clientY / innerHeight - 0.5).toFixed(3));
        const card = e.target instanceof Element ? e.target.closest<HTMLElement>('.spot') : null;
        if (card) {
          const box = card.getBoundingClientRect();
          card.style.setProperty('--mx', `${e.clientX - box.left}px`);
          card.style.setProperty('--my', `${e.clientY - box.top}px`);
        }
      });
    };
    addEventListener('pointermove', move, { passive: true });
    return () => removeEventListener('pointermove', move);
  }, []);

  const value = useMemo(() => ({ theme, opaque, setTheme, setOpaque, toast }), [theme, opaque, setTheme, setOpaque, toast]);

  return (
    <AppContext.Provider value={value}>
      {children}
      {message && (
        <div className={`toast glass${message.on ? ' on' : ''}`} role="status">
          {message.text}
        </div>
      )}
    </AppContext.Provider>
  );
}
