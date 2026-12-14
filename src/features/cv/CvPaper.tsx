'use client';

import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import { PAGE } from './paginate';
import { extraList, lines, skillList, type Cv, type Template, type Variant } from './model';

/* `page` : les blocs à montrer sur cette page ; sans lui, le CV entier. */
/* `photo` : adresse de l'image, absente si le CV n'en a pas ou si elle est masquée. */
type PaperProps = { cv: Cv; template: Template; accent: string; variant?: Variant; photo?: string; page?: ReadonlySet<string> };

/* Le gabarit unique du CV : aperçu, miniatures et export PDF. Les attributs data-u désignent les blocs
   que la pagination peut déplacer d'une page à l'autre. */
export function CvPaper({ cv, template, accent, variant, photo, page }: PaperProps) {
  const has = (key: string) => !page || page.has(key);
  const head = has('head') && (
    <div data-u="head" style={{ display: 'contents' }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- image privée, déjà à la bonne taille */}
      {photo && <img className="ph" src={photo} alt="Photographie" />}
      <h1>{cv.name || 'Votre nom'}</h1>
      <div className="role">{cv.title}</div>
      <div className="contact">{[cv.email, cv.phone, cv.city].filter(Boolean).map((v, i) => (<span key={i}>{v}</span>))}</div>
    </div>
  );
  const profile = cv.summary.trim() && has('profile') && (<><h4 data-u="profile">Profil</h4><p data-u="profile">{cv.summary}</p></>);

  /* Chaque réalisation est un bloc ; la première reste avec l'intitulé du poste. */
  const jobs = cv.experiences.filter((x) => x.role.trim() || x.company.trim() || x.bullets.trim());
  const blocksOf = (i: number) => Math.max(1, lines(jobs[i]!.bullets).length);
  const shown = jobs.map((x, i) => Array.from({ length: blocksOf(i) }, (_, j) => j).filter((j) => has(`x:${i}:${j}`)));
  const experiences = shown.some((s) => s.length) && (
    <>
      {has('x:0:0') && <h4 data-u="x:0:0">Expériences</h4>}
      {jobs.map((x, i) => {
        const visible = shown[i]!;
        if (!visible.length) return null;
        const first = visible[0] === 0;
        const bullets = lines(x.bullets);
        return (
          <div key={i} className="xp">
            {first && <header data-u={`x:${i}:0`}>{x.role}<span>{x.period}</span></header>}
            {first && <div className="co" data-u={`x:${i}:0`}>{x.company}</div>}
            {bullets.length > 0 && <ul>{visible.map((j) => (<li key={j} data-u={`x:${i}:${j}`}>{bullets[j]}</li>))}</ul>}
          </div>
        );
      })}
    </>
  );

  const schools = cv.education.filter((x) => x.degree.trim() || x.school.trim());
  const education = schools.some((_, i) => has(`e:${i}`)) && (
    <>
      {has('e:0') && <h4 data-u="e:0">Formation</h4>}
      {schools.map((x, i) => has(`e:${i}`) && (
        <div key={i} className="xp" data-u={`e:${i}`}><header>{x.degree}<span>{x.period}</span></header><div className="co">{x.school}</div></div>
      ))}
    </>
  );
  const tags = skillList(cv.skills);
  const skills = tags.length > 0 && has('skills') && (<><h4 data-u="skills">Compétences</h4><div className="tags" data-u="skills">{tags.map((s, i) => (<span key={i}>{s}</span>))}</div></>);

  /* Une ligne par bloc ; le titre reste avec la première. */
  const listed = (key: string, title: string, text: string) => {
    const all = lines(text);
    const visible = all.map((_, j) => j).filter((j) => has(`${key}:${j}`));
    return visible.length > 0 && (
      <div key={key}>
        {visible[0] === 0 && <h4 data-u={`${key}:0`}>{title}</h4>}
        <ul>{visible.map((j) => (<li key={j} data-u={`${key}:${j}`}>{all[j]}</li>))}</ul>
      </div>
    );
  };
  const languages = listed('lang', 'Langues', cv.languages ?? '');
  const certifications = listed('cert', 'Certifications', cv.certifications ?? '');
  const extras = extraList(cv).map((e, i) => listed(`o${i}`, e.title || 'Autres informations', e.text));

  return (
    <div className={`cv t-${template}${variant ? ` v-${variant}` : ''}`} style={{ '--cv': accent } as CSSProperties}>
      {template === 'lateral' ? (
        <><aside>{head}{skills}{languages}</aside><main>{profile}{experiences}{education}{certifications}{extras}</main></>
      ) : (
        <>{head && <div className={photo ? 'head has-photo' : 'head'}>{head}</div>}{profile}{experiences}{education}{skills}{languages}{certifications}{extras}</>
      )}
    </div>
  );
}

/* La feuille A4 (794 × 1123) mise à l'échelle de son emplacement. */
export function CvFit(props: PaperProps) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current!;
    const apply = (width: number) => el.style.setProperty('--k', String(width / PAGE.width));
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
