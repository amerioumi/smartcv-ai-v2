'use client';

import Link from 'next/link';
import { useMemo, useState, useTransition, type FormEvent } from 'react';
import { useApp } from '@/ui/AppProvider';
import { Icon, IconSpan, type IconName } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { AppHeader, AppShell } from '@/ui/shells';
import { archiveApplication, createApplication, followUpApplication, moveApplication, removeApplication, updateApplication } from './actions';
import {
  addDays, applicationInput, closed, dayLabel, emptyInput, filterApps, FOLLOW_UP_DAYS, inputOf, LIMITS, momentLabel, noFilters, parisNow, reminders, SORTS, sortApps, STATUS_LABELS, STATUSES, statsOf,
  type AppDoc, type AppEvent, type ApplicationInput, type Filters, type Sort, type Status,
} from './model';

export type CvChoice = { id: string; name: string };
export type LetterChoice = { id: string; company: string; role: string };
type Saved = { app: AppDoc; history: AppEvent[] };

const KPIS: [string, IconName][] = [['Actives', 'file'], ['Envoyées', 'mail'], ['Entretiens', 'user'], ['Offres', 'check']];
const EVENT_TEXT = (e: AppEvent) =>
  e.kind === 'created' ? `Créée · ${STATUS_LABELS[e.toStatus!]}` : e.kind === 'status' ? `${STATUS_LABELS[e.fromStatus!]} → ${STATUS_LABELS[e.toStatus!]}` : e.kind === 'followup' ? 'Relance effectuée' : e.kind === 'archived' ? 'Archivée' : 'Restaurée';

export function ApplicationsScreen({ initial, events: initialEvents, cvs, letters, openId }: { initial: AppDoc[]; events: AppEvent[]; cvs: CvChoice[]; letters: LetterChoice[]; openId?: string }) {
  const { toast } = useApp();
  const [apps, setApps] = useState(initial);
  const [events, setEvents] = useState(initialEvents);
  const [filters, setFilters] = useState<Filters>(noFilters);
  const [sort, setSort] = useState<Sort>('recent');
  const [editing, setEditing] = useState<AppDoc | 'new' | null>(() => initial.find((a) => a.id === openId) ?? null);
  const [newStatus, setNewStatus] = useState<Status>('todo');
  const [dragged, setDragged] = useState<string | null>(null);
  const [over, setOver] = useState<Status | null>(null);
  const [pending, start] = useTransition();

  const today = parisNow().day;
  const stats = useMemo(() => statsOf(apps, events), [apps, events]);
  const due = useMemo(() => reminders(apps), [apps]);
  const shown = useMemo(() => sortApps(filterApps(apps, filters, today), sort), [apps, filters, sort, today]);
  const filtered = filters.query !== '' || filters.status !== 'all' || filters.cvId !== 'all' || filters.due;

  const take = (saved: Saved) => {
    setApps((list) => (list.some((a) => a.id === saved.app.id) ? list.map((a) => (a.id === saved.app.id ? saved.app : a)) : [saved.app, ...list]));
    setEvents((list) => [...list.filter((e) => e.applicationId !== saved.app.id), ...saved.history]);
  };

  /* Le déplacement se voit tout de suite ; si le serveur refuse, la carte revient. */
  function move(id: string, status: Status) {
    const app = apps.find((a) => a.id === id);
    if (!app || app.status === status) return;
    const before = apps;
    setApps(apps.map((a) => (a.id === id ? { ...a, status } : a)));
    start(async () => {
      const result = await moveApplication(id, status);
      if (!result.ok) { setApps(before); toast(result.error); return; }
      take(result.data);
      toast(`${app.company} → ${STATUS_LABELS[status]}`);
    });
  }

  function followed(app: AppDoc) {
    start(async () => {
      const result = await followUpApplication(app.id, addDays(parisNow().day, FOLLOW_UP_DAYS));
      if (!result.ok) { toast(result.error); return; }
      take(result.data);
      toast(`Relance enregistrée · prochain rappel le ${dayLabel(result.data.app.followUpOn!)}`);
    });
  }

  const set = <K extends keyof Filters>(key: K, value: Filters[K]) => setFilters((f) => ({ ...f, [key]: value }));
  const open = (status: Status = 'todo') => { setNewStatus(status); setEditing('new'); };

  return (
    <AppShell page="candidatures">
      <AppHeader title="Suivi des candidatures" sub={`${stats.active} active${stats.active > 1 ? 's' : ''}${stats.archived ? ` · ${stats.archived} archivée${stats.archived > 1 ? 's' : ''}` : ''}`}>
        <button className="btn btn-primary btn-sm" type="button" onClick={() => open()}><IconSpan name="plus" />Ajouter</button>
      </AppHeader>

      <div className="stats" data-stats="">
        {KPIS.map(([label, icon], i) => (
          <article key={label} className="kpi glass spot"><span className="tile-ico"><Icon name={icon} /></span><b className="num">{[stats.active, stats.reached.sent, stats.reached.interview, stats.reached.offer][i]}</b><span>{label}</span></article>
        ))}
      </div>

      {due.length > 0 && (
        <section className="glass tile mt remind" aria-label="Rappels" data-reminders="">
          <div className="card-head"><h3>Rappels</h3><span className="muted small">{due.length} à venir ou en retard</span></div>
          <ul className="list">
            {due.map((r) => (
              <li key={`${r.kind}-${r.app.id}`} className="row" data-reminder={r.kind}>
                <span className={`chip ${r.late ? 'warn' : ''}`}><IconSpan name={r.kind === 'followup' ? 'mail' : 'user'} />{r.kind === 'followup' ? 'Relance' : 'Entretien'}</span>
                <span className="grow"><b>{r.app.company}</b><span>{r.app.role} · {r.late ? 'en retard depuis le ' : r.today && r.kind === 'followup' ? 'aujourd’hui · ' : ''}{r.kind === 'followup' ? dayLabel(r.on) : momentLabel(r.on)}</span></span>
                {r.kind === 'followup' && <button className="btn btn-ghost btn-sm" type="button" disabled={pending} onClick={() => followed(r.app)}>Relancée</button>}
                <button className="btn btn-ghost btn-sm" type="button" onClick={() => setEditing(r.app)}>Ouvrir</button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form className="toolbar glass mt" role="search" aria-label="Rechercher et filtrer" onSubmit={(e) => e.preventDefault()}>
        <label className="field grow">Rechercher<input type="search" value={filters.query} placeholder="Entreprise, poste, contact, notes…" onChange={(e) => set('query', e.target.value)} /></label>
        <label className="field">Étape<select value={filters.status} onChange={(e) => set('status', e.target.value as Status | 'all')}><option value="all">Toutes</option>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}</select></label>
        <label className="field">CV<select value={filters.cvId} onChange={(e) => set('cvId', e.target.value)}><option value="all">Tous</option>{cvs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
        <label className="field">Trier par<select value={sort} onChange={(e) => setSort(e.target.value as Sort)}>{SORTS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select></label>
        <div className="chips">
          <button className={`chip${filters.due ? ' on' : ''}`} type="button" aria-pressed={filters.due} onClick={() => set('due', !filters.due)}>Relances à faire</button>
          <button className={`chip${filters.archived ? ' on' : ''}`} type="button" aria-pressed={filters.archived} onClick={() => set('archived', !filters.archived)}>Archivées</button>
          {(filtered || filters.archived) && <button className="chip" type="button" onClick={() => setFilters(noFilters)}>Réinitialiser</button>}
        </div>
      </form>

      {!apps.length && (
        <p className="glass wrapline mt" data-empty="" style={{ padding: '14px 18px', borderRadius: 22 }}><span className="muted">Aucune candidature pour l’instant. Ajoutez la première : elle apparaîtra dans « À préparer ».</span></p>
      )}
      {!!apps.length && !shown.length && <p className="muted small mt" data-none="">Aucune candidature ne correspond à ces filtres.</p>}

      <p className="glass wrapline" style={{ display: 'inline-flex', margin: 'var(--gap) 0', padding: '8px 16px', borderRadius: 999 }}><span className="small muted">Glissez une carte d’une colonne à l’autre, ou utilisez le menu de la carte.</span></p>
      <div className="kanban" role="region" aria-label="Tableau des candidatures" tabIndex={0}>
        {STATUSES.map((status) => {
          const cards = shown.filter((a) => a.status === status);
          return (
            <section
              key={status}
              className={`lane glass${over === status ? ' over' : ''}${filters.status !== 'all' && filters.status !== status ? ' off' : ''}`}
              aria-label={STATUS_LABELS[status]}
              onDragOver={(e) => { e.preventDefault(); setOver(status); }}
              onDragLeave={() => setOver((o) => (o === status ? null : o))}
              onDrop={(e) => { e.preventDefault(); setOver(null); if (dragged) move(dragged, status); setDragged(null); }}
            >
              <h3>{STATUS_LABELS[status]}<span className="chip num">{cards.length}</span></h3>
              {cards.map((a) => (
                <article key={a.id} className={`job${dragged === a.id ? ' drag' : ''}`} draggable data-app={a.id}
                  onDragStart={(e) => { setDragged(a.id); e.dataTransfer.setData('text/plain', a.id); }} onDragEnd={() => { setDragged(null); setOver(null); }}>
                  <button className="job-open" type="button" onClick={() => setEditing(a)} aria-label={`Ouvrir ${a.company}, ${a.role}`}><b>{a.company}</b><span>{a.role}</span></button>
                  <span className="job-meta">
                    {a.status === 'interview' && a.interviewAt && <span className="chip"><IconSpan name="user" />{momentLabel(a.interviewAt)}</span>}
                    {a.followUpOn && !closed(a) && <span className={`chip${a.followUpOn <= today ? ' warn' : ''}`}><IconSpan name="mail" />Relance {dayLabel(a.followUpOn)}</span>}
                    {a.appliedOn && !a.followUpOn && <span className="chip">Envoyée {dayLabel(a.appliedOn)}</span>}
                    {a.contactName && <span className="chip">{a.contactName}</span>}
                  </span>
                  <select aria-label={`Étape de ${a.company}`} value={a.status} onChange={(e) => move(a.id, e.target.value as Status)}>
                    {STATUSES.map((s) => (<option key={s} value={s}>{STATUS_LABELS[s]}</option>))}
                  </select>
                </article>
              ))}
              {!cards.length && <p className="muted small lane-empty">Aucune candidature</p>}
            </section>
          );
        })}
      </div>

      {editing && (
        <EditDialog
          key={editing === 'new' ? 'new' : editing.id}
          app={editing === 'new' ? null : editing} startStatus={newStatus} cvs={cvs} letters={letters}
          history={editing === 'new' ? [] : events.filter((e) => e.applicationId === editing.id).sort((a, b) => b.at.localeCompare(a.at))}
          onClose={() => setEditing(null)}
          onSaved={(saved, message) => { take(saved); setEditing(null); toast(message); }}
          onRemoved={(id, name) => { setApps((l) => l.filter((a) => a.id !== id)); setEvents((l) => l.filter((e) => e.applicationId !== id)); setEditing(null); toast(`${name} supprimée`); }}
        />
      )}
    </AppShell>
  );
}

function EditDialog({ app, startStatus, cvs, letters, history, onClose, onSaved, onRemoved }: {
  app: AppDoc | null; startStatus: Status; cvs: CvChoice[]; letters: LetterChoice[]; history: AppEvent[];
  onClose: () => void; onSaved: (saved: Saved, message: string) => void; onRemoved: (id: string, name: string) => void;
}) {
  const [form, setForm] = useState<ApplicationInput>(() => (app ? inputOf(app) : emptyInput(startStatus)));
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const field = <K extends keyof ApplicationInput>(key: K) => ({ value: (form[key] ?? '') as string, onChange: (e: { target: { value: string } }) => setForm((f) => ({ ...f, [key]: e.target.value })) });

  async function submit(e: FormEvent) {
    e.preventDefault();
    const parsed = applicationInput.safeParse(form);
    if (!parsed.success) { setError('Vérifiez les champs : l’entreprise et le poste sont obligatoires, les dates, l’adresse de l’offre et l’e-mail doivent être valides.'); return; }
    setBusy(true); setError('');
    const result = app ? await updateApplication(app.id, form) : await createApplication(form);
    setBusy(false);
    if (!result.ok) { setError(result.error); return; }
    onSaved(result.data, app ? 'Candidature enregistrée' : `${result.data.app.company} ajoutée`);
  }
  async function archive() {
    if (!app) return;
    setBusy(true);
    const result = await archiveApplication(app.id, !app.archived);
    setBusy(false);
    if (!result.ok) { setError(result.error); return; }
    onSaved(result.data, app.archived ? 'Candidature restaurée' : 'Candidature archivée');
  }
  async function remove() {
    if (!app) return;
    setBusy(true);
    const result = await removeApplication(app.id);
    setBusy(false);
    if (!result.ok) { setError(result.error); setConfirm(false); return; }
    onRemoved(app.id, app.company);
  }

  if (confirm && app) {
    return (
      <Modal title="Supprimer la candidature ?" onClose={() => setConfirm(false)}>
        <p className="muted">« {app.company} — {app.role} » et son historique seront effacés. Votre CV et votre lettre ne sont pas touchés. Pour la garder sans qu’elle encombre le tableau, archivez-la plutôt.</p>
        {error && <p className="error mt" role="alert">{error}</p>}
        <div className="wrapline mt"><button className="btn btn-primary" type="button" disabled={busy} onClick={remove}>Supprimer</button><button className="btn btn-ghost" type="button" onClick={() => setConfirm(false)}>Annuler</button></div>
      </Modal>
    );
  }

  return (
    <Modal title={app ? `${app.company} · ${app.role}` : 'Nouvelle candidature'} wide onClose={onClose}>
      <form className="form app-form" onSubmit={submit} noValidate>
        <div className="app-grid">
          <label className="field">Entreprise<input required maxLength={LIMITS.company} {...field('company')} /></label>
          <label className="field">Poste<input required maxLength={LIMITS.role} {...field('role')} /></label>
          <label className="field">Étape<select {...field('status')}>{STATUSES.map((s) => <option key={s} value={s}>{STATUS_LABELS[s]}</option>)}</select></label>
          <label className="field">Envoyée le<input type="date" {...field('appliedOn')} /></label>
          <label className="field">Prochaine relance<input type="date" {...field('followUpOn')} /></label>
          <label className="field">Entretien<input type="datetime-local" {...field('interviewAt')} /></label>
          <label className="field">CV utilisé<select value={form.cvId ?? ''} onChange={(e) => setForm((f) => ({ ...f, cvId: e.target.value || null }))}><option value="">Aucun</option>{cvs.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label>
          <label className="field">Lettre de motivation<select value={form.letterId ?? ''} onChange={(e) => setForm((f) => ({ ...f, letterId: e.target.value || null }))}><option value="">Aucune</option>{letters.map((l) => <option key={l.id} value={l.id}>{l.company} · {l.role}</option>)}</select></label>
          <label className="field">Adresse de l’offre<input type="url" inputMode="url" placeholder="https://…" maxLength={LIMITS.url} {...field('offerUrl')} /></label>
        </div>
        <label className="field">Texte de l’offre<textarea rows={4} maxLength={LIMITS.offerText} {...field('offerText')} /></label>
        <div className="app-grid">
          <label className="field">Contact (recruteur)<input maxLength={LIMITS.name} autoComplete="off" {...field('contactName')} /></label>
          <label className="field">E-mail du contact<input type="email" maxLength={LIMITS.email} autoComplete="off" {...field('contactEmail')} /></label>
          <label className="field">Téléphone du contact<input type="tel" maxLength={LIMITS.phone} autoComplete="off" {...field('contactPhone')} /></label>
        </div>
        <label className="field">Notes personnelles<textarea rows={4} maxLength={LIMITS.notes} {...field('notes')} /></label>
        {app && (
          <p className="small wrapline">
            {app.cvId && <Link className="chip" href={`/createur?cv=${app.cvId}`}>Ouvrir le CV</Link>}
            {app.letterId && <Link className="chip" href={`/lettres?lettre=${app.letterId}`}>Ouvrir la lettre</Link>}
            <Link className="chip" href="/adaptation">Adapter le CV à l’offre</Link>
            <Link className="chip" href="/entretiens">Préparer l’entretien</Link>
          </p>
        )}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="wrapline">
          <button className="btn btn-primary" disabled={busy}>{app ? 'Enregistrer' : 'Ajouter'}</button>
          {app && <button className="btn btn-ghost" type="button" disabled={busy} onClick={archive}>{app.archived ? 'Restaurer' : 'Archiver'}</button>}
          {app && <button className="btn btn-ghost" type="button" disabled={busy} onClick={() => setConfirm(true)}>Supprimer</button>}
        </div>
      </form>
      {app && (
        <section className="mt" aria-label="Historique" data-history="">
          <h3 className="small">Historique</h3>
          <ul className="list hist">
            {history.map((e) => (<li key={e.id} className="row"><span className="grow"><b>{EVENT_TEXT(e)}</b><span suppressHydrationWarning>{new Date(e.at).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })}</span></span></li>))}
          </ul>
        </section>
      )}
    </Modal>
  );
}
