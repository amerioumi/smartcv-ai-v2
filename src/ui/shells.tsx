import Link from 'next/link';
import type { ReactNode } from 'react';
import { Logo } from './icons';
import { Lens } from './Lens';
import { Rail } from './Rail';
import { ToolButtons } from './ToolButtons';

/* Le décor photographique, fixe derrière toutes les pages. */
export const Env = () => <div className="env" aria-hidden="true" />;

export const Brand = () => (
  <Link className="brand" href="/"><Logo />SmartCV AI</Link>
);

export function AppShell({ page, children }: { page: string; children: ReactNode }) {
  return (
    <div className="app" data-page={page}>
      <Env />
      <Rail />
      <main id="contenu" tabIndex={-1}>{children}</main>
    </div>
  );
}

type HeaderProps = { title: string; sub?: string; rise?: boolean; children?: ReactNode };

export function AppHeader({ title, sub = '', rise = true, children }: HeaderProps) {
  const animation = rise ? ' rise' : '';
  return (
    <header className="apphead">
      <div className={`hello glass${animation}`}><h1>{title}</h1><span className="muted small">{sub}</span></div>
      <Lens className={`tools glass lens${animation}`} data-tools=""><ToolButtons />{children}</Lens>
    </header>
  );
}

export function AuthShell({ solo, children }: { solo?: boolean; children: ReactNode }) {
  return (
    <>
      <Env />
      <div className="auth">
        <Lens as="header" className="auth-bar glass lens"><Brand /><div className="tools" data-tools=""><ToolButtons /></div></Lens>
        <main id="contenu" tabIndex={-1} className={`auth-main${solo ? ' solo' : ''}`}>{children}</main>
      </div>
    </>
  );
}
