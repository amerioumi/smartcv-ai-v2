'use client';

import { useRef, useState, type FormEvent } from 'react';
import { useApp } from '@/ui/AppProvider';
import { Icon, IconSpan, type IconName } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { AppHeader, AppShell } from '@/ui/shells';
import { countReached, DEMO_JOBS, LANES, type Job } from './jobs';

const STATS: [string, number, IconName][] = [['Envoyées', 1, 'mail'], ['Relancées', 2, 'arrow'], ['Entretiens', 3, 'user'], ['Offres', 4, 'check']];

export function PipelineScreen() {
  const { toast } = useApp();
  const [jobs, setJobs] = useState(DEMO_JOBS);
  const [adding, setAdding] = useState(false);
  const [dragged, setDragged] = useState<number | null>(null);
  const [over, setOver] = useState<number | null>(null);
  const nextId = useRef(DEMO_JOBS.length + 1);

  const move = (id: number, lane: number) => {
    const job = jobs.find((j) => j.id === id);
    if (!job || job.lane === lane) return;
    setJobs(jobs.map((j) => (j.id === id ? { ...j, lane } : j)));
    toast(`${job.company} → ${LANES[lane]}`);
  };

  function add(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const job: Job = { id: nextId.current++, lane: Number(data.get('lane')), company: String(data.get('company')), role: String(data.get('role')), note: 'Ajoutée aujourd’hui' };
    setJobs([...jobs, job]);
    setAdding(false);
  }

  return (
    <AppShell page="candidatures">
      <AppHeader title="Suivi des candidatures" sub="Entreprises fictives · depuis septembre">
        <button className="btn btn-primary btn-sm" type="button" onClick={() => setAdding(true)}><IconSpan name="plus" />Ajouter</button>
      </AppHeader>
      <div className="stats">
        {STATS.map(([label, lane, icon]) => (
          <article key={label} className="kpi glass spot"><span className="tile-ico"><Icon name={icon} /></span><b className="num">{countReached(jobs, lane)}</b><span>{label}</span></article>
        ))}
      </div>
      <p className="glass wrapline" style={{ display: 'inline-flex', margin: 'var(--gap) 0', padding: '8px 16px', borderRadius: 999 }}>
        <span className="small muted">Glissez une carte d’une colonne à l’autre, ou utilisez son menu.</span>
      </p>
      <div className="kanban">
        {LANES.map((name, lane) => (
          <section
            key={name}
            className={`lane glass${over === lane ? ' over' : ''}`}
            aria-label={name}
            onDragOver={(e) => { e.preventDefault(); setOver(lane); }}
            onDrop={(e) => { e.preventDefault(); setOver(null); if (dragged !== null) move(dragged, lane); }}
          >
            <h3>{name}<span className="chip num">{jobs.filter((j) => j.lane === lane).length}</span></h3>
            {jobs.filter((j) => j.lane === lane).map((j) => (
              <article
                key={j.id}
                className={`job${dragged === j.id ? ' drag' : ''}`}
                draggable
                onDragStart={(e) => { setDragged(j.id); e.dataTransfer.setData('text/plain', String(j.id)); }}
                onDragEnd={() => { setDragged(null); setOver(null); }}
              >
                <b>{j.company}</b><span>{j.role}</span><span className="mt">{j.note}</span>
                <select aria-label={`Étape de ${j.company}`} value={lane} onChange={(e) => move(j.id, Number(e.target.value))}>
                  {LANES.map((l, k) => (<option key={l} value={k}>{l}</option>))}
                </select>
              </article>
            ))}
          </section>
        ))}
      </div>
      {adding && (
        <Modal title="Nouvelle candidature" onClose={() => setAdding(false)}>
          <form className="form" onSubmit={add}>
            <label className="field">Entreprise<input name="company" required /></label>
            <label className="field">Poste<input name="role" required /></label>
            <label className="field">Étape<select name="lane">{LANES.map((l, k) => (<option key={l} value={k}>{l}</option>))}</select></label>
            <button className="btn btn-primary">Ajouter</button>
          </form>
        </Modal>
      )}
    </AppShell>
  );
}
