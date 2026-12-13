'use client';

import { useState } from 'react';
import { Icon, type IconName } from '@/ui/icons';
import type { Cv } from './model';

type FieldProps = { label: string; value: string; rows?: number; onChange: (value: string) => void };

const Field = ({ label, value, rows, onChange }: FieldProps) => (
  <label className="field">
    {label}
    {rows ? <textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} /> : <input value={value} onChange={(e) => onChange(e.target.value)} />}
  </label>
);

export function Editor({ cv, onChange }: { cv: Cv; onChange: (cv: Cv) => void }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set(['identite', 'experiences']));
  const set = <K extends keyof Cv>(key: K, value: Cv[K]) => onChange({ ...cv, [key]: value });
  const experience = (i: number, key: keyof Cv['experiences'][number], value: string) =>
    set('experiences', cv.experiences.map((x, j) => (j === i ? { ...x, [key]: value } : x)));
  const education = (i: number, key: keyof Cv['education'][number], value: string) =>
    set('education', cv.education.map((x, j) => (j === i ? { ...x, [key]: value } : x)));

  const sections: { id: string; icon: IconName; name: string; body: React.ReactNode }[] = [
    {
      id: 'identite', icon: 'user', name: 'Identité', body: (
        <>
          <div className="pair"><Field label="Nom complet" value={cv.name} onChange={(v) => set('name', v)} /><Field label="Poste visé" value={cv.title} onChange={(v) => set('title', v)} /></div>
          <Field label="Adresse e-mail" value={cv.email} onChange={(v) => set('email', v)} />
          <div className="pair"><Field label="Téléphone" value={cv.phone} onChange={(v) => set('phone', v)} /><Field label="Ville" value={cv.city} onChange={(v) => set('city', v)} /></div>
        </>
      ),
    },
    { id: 'profil', icon: 'edit', name: 'Profil', body: <Field label="Résumé" rows={5} value={cv.summary} onChange={(v) => set('summary', v)} /> },
    {
      id: 'experiences', icon: 'layers', name: 'Expériences', body: (
        <>
          {cv.experiences.map((x, i) => (
            <div key={i} className="entry">
              <div className="pair"><Field label="Poste" value={x.role} onChange={(v) => experience(i, 'role', v)} /><Field label="Entreprise" value={x.company} onChange={(v) => experience(i, 'company', v)} /></div>
              <Field label="Période" value={x.period} onChange={(v) => experience(i, 'period', v)} />
              <Field label="Réalisations (une par ligne)" rows={3} value={x.bullets} onChange={(v) => experience(i, 'bullets', v)} />
              <button className="btn btn-ghost btn-sm" type="button" style={{ alignSelf: 'flex-start' }} onClick={() => set('experiences', cv.experiences.filter((_, j) => j !== i))}>Retirer</button>
            </div>
          ))}
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => set('experiences', [...cv.experiences, { role: 'Nouveau poste', company: 'Entreprise', period: 'Année', bullets: '' }])}>
            <Icon name="plus" />Ajouter une expérience
          </button>
        </>
      ),
    },
    {
      id: 'formation', icon: 'file', name: 'Formation', body: cv.education.map((x, i) => (
        <div key={i} className="entry">
          <Field label="Diplôme" value={x.degree} onChange={(v) => education(i, 'degree', v)} />
          <div className="pair"><Field label="Établissement" value={x.school} onChange={(v) => education(i, 'school', v)} /><Field label="Période" value={x.period} onChange={(v) => education(i, 'period', v)} /></div>
        </div>
      )),
    },
    { id: 'competences', icon: 'grid', name: 'Compétences', body: <Field label="Séparées par des virgules" rows={3} value={cv.skills} onChange={(v) => set('skills', v)} /> },
  ];

  return (
    <div className="editor" data-editor="">
      {sections.map((s) => (
        <details
          key={s.id}
          className="acc"
          open={open.has(s.id)}
          onToggle={(e) => {
            const isOpen = e.currentTarget.open;
            setOpen((current) => {
              if (current.has(s.id) === isOpen) return current;
              const next = new Set(current);
              if (isOpen) next.add(s.id); else next.delete(s.id);
              return next;
            });
          }}
        >
          <summary><Icon name={s.icon} />{s.name}<Icon name="chev" className="chev" /></summary>
          <div className="acc-body">{s.body}</div>
        </details>
      ))}
    </div>
  );
}

