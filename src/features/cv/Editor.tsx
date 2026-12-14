'use client';

import { useState } from 'react';
import { Icon, type IconName } from '@/ui/icons';
import { emptyEducation, emptyExperience, type Cv } from './model';
import { LIMITS } from './validation';

type FieldProps = { label: string; value: string; rows?: number; max?: number; onChange: (value: string) => void };

/* `max` : la même limite que sur le serveur, pour que la saisie ne soit jamais refusée à l'enregistrement. */
const Field = ({ label, value, rows, max = LIMITS.line, onChange }: FieldProps) => (
  <label className="field">
    {label}
    {rows ? <textarea rows={rows} maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} /> : <input maxLength={max} value={value} onChange={(e) => onChange(e.target.value)} />}
  </label>
);

/* `photo` : le bloc photo, enregistré à part du texte. */
export function Editor({ cv, onChange, photo, openAll }: { cv: Cv; onChange: (cv: Cv) => void; photo: React.ReactNode; openAll?: boolean }) {
  const [open, setOpen] = useState<ReadonlySet<string>>(new Set(openAll ? ['identite', 'profil', 'experiences', 'formation', 'competences', 'langues', 'certifications', 'autres'] : ['identite', 'experiences']));
  const set = <K extends keyof Cv>(key: K, value: Cv[K]) => onChange({ ...cv, [key]: value });
  const experience = (i: number, key: keyof Cv['experiences'][number], value: string) =>
    set('experiences', cv.experiences.map((x, j) => (j === i ? { ...x, [key]: value } : x)));
  const education = (i: number, key: keyof Cv['education'][number], value: string) =>
    set('education', cv.education.map((x, j) => (j === i ? { ...x, [key]: value } : x)));

  const extras = cv.extras ?? [];
  const extra = (i: number, key: 'title' | 'text', value: string) => set('extras', extras.map((x, j) => (j === i ? { ...x, [key]: value } : x)));

  const sections: { id: string; icon: IconName; name: string; body: React.ReactNode }[] = [
    {
      id: 'identite', icon: 'user', name: 'Identité', body: (
        <>
          <div className="pair"><Field label="Nom complet" value={cv.name} onChange={(v) => set('name', v)} /><Field label="Poste visé" value={cv.title} onChange={(v) => set('title', v)} /></div>
          <Field label="Adresse e-mail" value={cv.email} onChange={(v) => set('email', v)} />
          <div className="pair"><Field label="Téléphone" value={cv.phone} onChange={(v) => set('phone', v)} /><Field label="Ville" value={cv.city} onChange={(v) => set('city', v)} /></div>
          {photo}
        </>
      ),
    },
    { id: 'profil', icon: 'edit', name: 'Profil', body: <Field label="Résumé" rows={5} max={LIMITS.summary} value={cv.summary} onChange={(v) => set('summary', v)} /> },
    {
      id: 'experiences', icon: 'layers', name: 'Expériences', body: (
        <>
          {cv.experiences.map((x, i) => (
            <div key={i} className="entry">
              <div className="pair"><Field label="Poste" value={x.role} onChange={(v) => experience(i, 'role', v)} /><Field label="Entreprise" value={x.company} onChange={(v) => experience(i, 'company', v)} /></div>
              <Field label="Période" value={x.period} onChange={(v) => experience(i, 'period', v)} />
              <Field label="Réalisations (une par ligne)" rows={3} max={LIMITS.bullets} value={x.bullets} onChange={(v) => experience(i, 'bullets', v)} />
              <button className="btn btn-ghost btn-sm" type="button" style={{ alignSelf: 'flex-start' }} onClick={() => set('experiences', cv.experiences.filter((_, j) => j !== i))}>Retirer</button>
            </div>
          ))}
          <button className="btn btn-ghost btn-sm" type="button" disabled={cv.experiences.length >= LIMITS.experiences} onClick={() => set('experiences', [...cv.experiences, emptyExperience()])}>
            <Icon name="plus" />Ajouter une expérience
          </button>
        </>
      ),
    },
    {
      id: 'formation', icon: 'file', name: 'Formation', body: (
        <>
          {cv.education.map((x, i) => (
            <div key={i} className="entry">
              <Field label="Diplôme" value={x.degree} onChange={(v) => education(i, 'degree', v)} />
              <div className="pair"><Field label="Établissement" value={x.school} onChange={(v) => education(i, 'school', v)} /><Field label="Période" value={x.period} onChange={(v) => education(i, 'period', v)} /></div>
              <button className="btn btn-ghost btn-sm" type="button" style={{ alignSelf: 'flex-start' }} onClick={() => set('education', cv.education.filter((_, j) => j !== i))}>Retirer</button>
            </div>
          ))}
          <button className="btn btn-ghost btn-sm" type="button" disabled={cv.education.length >= LIMITS.education} onClick={() => set('education', [...cv.education, emptyEducation()])}>
            <Icon name="plus" />Ajouter une formation
          </button>
        </>
      ),
    },
    { id: 'competences', icon: 'grid', name: 'Compétences', body: <Field label="Séparées par des virgules" rows={3} max={LIMITS.skills} value={cv.skills} onChange={(v) => set('skills', v)} /> },
    { id: 'langues', icon: 'target', name: 'Langues', body: <Field label="Une langue par ligne, avec le niveau" rows={3} max={LIMITS.languages} value={cv.languages ?? ''} onChange={(v) => set('languages', v)} /> },
    { id: 'certifications', icon: 'check', name: 'Certifications', body: <Field label="Une certification par ligne" rows={3} max={LIMITS.certifications} value={cv.certifications ?? ''} onChange={(v) => set('certifications', v)} /> },
    {
      id: 'autres', icon: 'plus', name: 'Autres rubriques', body: (
        <>
          {extras.map((x, i) => (
            <div key={i} className="entry">
              <Field label="Titre de la rubrique" value={x.title} onChange={(v) => extra(i, 'title', v)} />
              <Field label="Contenu (une ligne par élément)" rows={3} max={LIMITS.extra} value={x.text} onChange={(v) => extra(i, 'text', v)} />
              <button className="btn btn-ghost btn-sm" type="button" style={{ alignSelf: 'flex-start' }} onClick={() => set('extras', extras.filter((_, j) => j !== i))}>Retirer</button>
            </div>
          ))}
          <button className="btn btn-ghost btn-sm" type="button" disabled={extras.length >= LIMITS.extras} onClick={() => set('extras', [...extras, { title: '', text: '' }])}>
            <Icon name="plus" />Ajouter une rubrique
          </button>
        </>
      ),
    },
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

