'use client';

import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { lines, skillList, type Cv, type Template, type Variant } from './model';

type PaperProps = { cv: Cv; template: Template; accent: string; variant?: Variant };

/* Le gabarit unique du CV : aperçu, miniatures et, plus tard, export PDF. */
export function CvPaper({ cv, template, accent, variant }: PaperProps) {
  const head = (
    <>
      <h1>{cv.name || 'Votre nom'}</h1>
      <div className="role">{cv.title}</div>
      <div className="contact"><span>{cv.email}</span><span>{cv.phone}</span><span>{cv.city}</span></div>
    </>
  );
  const profile = (<><h4>Profil</h4><p>{cv.summary}</p></>);
  const experiences = (
    <>
      <h4>Expériences</h4>
      {cv.experiences.map((x, i) => (
        <div key={i} className="xp">
          <header>{x.role}<span>{x.period}</span></header>
          <div className="co">{x.company}</div>
          <ul>{lines(x.bullets).map((l, j) => (<li key={j}>{l}</li>))}</ul>
        </div>
      ))}
    </>
  );
  const education = (
    <>
      <h4>Formation</h4>
      {cv.education.map((x, i) => (
        <div key={i} className="xp"><header>{x.degree}<span>{x.period}</span></header><div className="co">{x.school}</div></div>
      ))}
    </>
  );
  const skills = (<><h4>Compétences</h4><div className="tags">{skillList(cv.skills).map((s, i) => (<span key={i}>{s}</span>))}</div></>);
  return (
    <div className={`cv t-${template}${variant ? ` v-${variant}` : ''}`} style={{ '--cv': accent } as CSSProperties}>
      {template === 'lateral' ? (
        <><aside>{head}{skills}</aside><main>{profile}{experiences}{education}</main></>
      ) : (
        <><div className="head">{head}</div>{profile}{experiences}{education}{skills}</>
      )}
    </div>
  );
}

/* La feuille A4 (794 × 1123) mise à l'échelle de son emplacement. */
export function CvFit(props: PaperProps) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const apply = (width: number) => el.style.setProperty('--k', String(width / 794));
    apply(el.clientWidth);
    const observer = new ResizeObserver(([entry]) => apply(entry!.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="cv-fit">
      <CvPaper {...props} />
    </div>
  );
}
