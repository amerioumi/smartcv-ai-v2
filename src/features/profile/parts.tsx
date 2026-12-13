import type { CSSProperties, ReactNode } from 'react';

export function Card({ title, delay, children }: { title: string; delay?: string; children: ReactNode }) {
  return (
    <section className="tile glass rise" style={delay ? ({ '--d': delay } as CSSProperties) : undefined}>
      <div className="card-head"><h3>{title}</h3></div>
      {children}
    </section>
  );
}

export const ErrorLine = ({ text }: { text: string }) => <p className="error" role="alert">{text}</p>;
