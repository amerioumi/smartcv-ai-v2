import type { Metadata, Viewport } from 'next';
import { cookies, headers } from 'next/headers';
import type { ReactNode } from 'react';
import { OPAQUE_COOKIE, THEME_COOKIE, toTheme } from '@/lib/preferences';
import { AppProvider } from '@/ui/AppProvider';
/* Même ordre que dans les maquettes : socle, identité, écrans. */
import '@/styles/fonts.css';
import '@/styles/core.css';
import '@/styles/horizon.css';
import '@/styles/pages.css';
import '@/styles/app.css';

/* Les actions d'IA attendent la réponse du modèle : 60 s au plus sur l'hébergement serverless (Vercel). */
export const maxDuration = 60;

export const metadata: Metadata = {
  title: { default: 'SmartCV AI — Horizon Liquid Glass', template: '%s — SmartCV AI' },
  description: 'Créer, mesurer et adapter son CV à chaque offre.',
};
export const viewport: Viewport = { width: 'device-width', initialScale: 1 };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [store, head] = await Promise.all([cookies(), headers()]);
  /* ?theme= l'emporte sur le cookie : utile pour les liens et les tests. */
  const theme = toTheme(head.get('x-theme') ?? store.get(THEME_COOKIE)?.value);
  const opaque = store.get(OPAQUE_COOKIE)?.value === '1';
  return (
    <html lang="fr" data-theme={theme} className={opaque ? 'opaque' : undefined} suppressHydrationWarning>
      <body>
        <a className="skip-link" href="#contenu">Aller au contenu</a>
        <div id="grain" />
        <AppProvider initialTheme={theme} initialOpaque={opaque}>{children}</AppProvider>
      </body>
    </html>
  );
}
