import type { ReactNode } from 'react';
import { Icon, type IconName } from '@/ui/icons';

/* Liste vide : dire pourquoi et proposer l'action suivante. */
export function EmptyState({ icon, title, text, children }: { icon: IconName; title: string; text: string; children?: ReactNode }) {
  return (
    <div className="state empty">
      <span className="tile-ico"><Icon name={icon} /></span>
      <b>{title}</b>
      <p className="muted small">{text}</p>
      {children && <div className="wrapline">{children}</div>}
    </div>
  );
}
