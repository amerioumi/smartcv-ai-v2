import Link from 'next/link';
import type { ReactNode } from 'react';
import { AuthShell } from '@/ui/shells';

export const LEGAL_PAGES = [
  ['/mentions-legales', 'Mentions légales'], ['/conditions-utilisation', 'Conditions d’utilisation'],
  ['/confidentialite', 'Confidentialité'], ['/cookies', 'Cookies'],
] as const;

/* Information à fournir par l'éditeur avant la mise en ligne. */
export const Todo = ({ children }: { children: ReactNode }) => <span className="todo">[à compléter : {children}]</span>;

export function LegalScreen({ title, children }: { title: string; children: ReactNode }) {
  return (
    <AuthShell solo>
      <div>
        <article className="glass rise legal">
          <h1>{title}</h1>
          <p className="chip warn">Modèle à faire relire par un juriste avant mise en ligne</p>
          {children}
        </article>
        <nav className="wrapline legal-nav" aria-label="Pages légales">
          {LEGAL_PAGES.map(([href, label]) => (<Link key={href} className="btn btn-ghost btn-sm" href={href}>{label}</Link>))}
        </nav>
      </div>
    </AuthShell>
  );
}
