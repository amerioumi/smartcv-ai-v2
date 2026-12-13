import Link from 'next/link';
import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/ui/icons';
import { AuthShell } from '@/ui/shells';

type Props = { icon: IconName; chip: string; title: string; text: string; children?: ReactNode };

/* Page d'état : erreur, maintenance, hors ligne… toujours avec une sortie. */
export function StatusScreen({ icon, chip, title, text, children }: Props) {
  return (
    <AuthShell solo>
      <section className="auth-card glass rise state">
        <span className="tile-ico"><Icon name={icon} /></span>
        <span className="chip">{chip}</span>
        <h1>{title}</h1>
        <p className="muted">{text}</p>
        <div className="wrapline">{children ?? <Link className="btn btn-primary" href="/">Retour à l’accueil</Link>}</div>
      </section>
    </AuthShell>
  );
}
