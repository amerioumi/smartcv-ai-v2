'use client';

import Link from 'next/link';
import { useState, type CSSProperties, type FormEvent } from 'react';
import { deleteCv, duplicateCv, renameCv } from '@/features/cv/actions';
import { CvFit } from '@/features/cv/CvPaper';
import { shownPhoto } from '@/features/cv/photo';
import { ImportPanel, type Imported } from '@/features/import/ImportPanel';
import { ImportReview } from '@/features/import/ImportReview';
import { clearDraft } from '@/features/cv/draft';
import { layoutOf } from '@/features/cv/model';
import type { CvDoc } from '@/features/cv/store';
import { ago } from '@/features/cv/time';
import { LIMITS } from '@/features/cv/validation';
import { EmptyState } from '@/features/states/EmptyState';
import { removeLetter } from '@/features/letters/actions';
import type { LetterDoc } from '@/features/letters/store';
import { useApp } from '@/ui/AppProvider';
import { IconSpan } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { AppHeader, AppShell } from '@/ui/shells';

const FILTERS = [['all', 'Tous'], ['cv', 'CV'], ['lettre', 'Lettres']] as const;
type Dialog = { kind: 'rename' | 'delete'; doc: CvDoc } | { kind: 'delete-letter'; letter: LetterDoc };

/* Recherche sans tenir compte des accents ni de la casse. */
const plain = (value: string) => value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function DocumentsScreen({ initial, initialLetters }: { initial: CvDoc[]; initialLetters: LetterDoc[] }) {
  const [letters, setLetters] = useState(initialLetters);
  const [imported, setImported] = useState<Imported | null>(null);
  const { toast } = useApp();
  const [docs, setDocs] = useState(initial);
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const [query, setQuery] = useState('');
  const [dialog, setDialog] = useState<Dialog | null>(null);
  const [busy, setBusy] = useState(false);
  const list = filter === 'lettre' ? [] : docs.filter((d) => plain(d.name).includes(plain(query)));
  const found = filter === 'cv' ? [] : letters.filter((l) => plain(`Lettre ${l.company} ${l.role}`).includes(plain(query)));

  /* Une seule opération à la fois, et une erreur dite plutôt que tue. */
  async function act<T>(work: () => Promise<{ ok: true; data: T } | { ok: false; error: string }>, done: (data: T) => void) {
    if (busy) return;
    setBusy(true);
    try {
      const reply = await work();
      if (reply.ok) done(reply.data); else toast(reply.error);
    } catch {
      toast('Connexion impossible : vérifiez votre réseau.');
    } finally {
      setBusy(false);
    }
  }

  const duplicate = (doc: CvDoc) => act(() => duplicateCv(doc.id), (copy) => {
    setDocs((all) => [copy, ...all]);
    toast('Copie créée.');
  });

  function rename(e: FormEvent<HTMLFormElement>, doc: CvDoc) {
    e.preventDefault();
    const name = String(new FormData(e.currentTarget).get('name')).trim();
    if (!name) return toast('Indiquez un nom.');
    void act(() => renameCv(doc.id, name), (saved) => {
      setDocs((all) => all.map((d) => (d.id === saved.id ? saved : d)));
      setDialog(null);
      toast('CV renommé.');
    });
  }

  const remove = (doc: CvDoc) => act(() => deleteCv(doc.id), () => {
    clearDraft(doc.id);
    setDocs((all) => all.filter((d) => d.id !== doc.id));
    setDialog(null);
    toast('CV supprimé.');
  });

  const forget = (letter: LetterDoc) => act(() => removeLetter(letter.id), () => {
    setLetters((all) => all.filter((l) => l.id !== letter.id));
    setDialog(null);
    toast('Lettre supprimée.');
  });

  if (imported) return <ImportReview data={imported} onCancel={() => setImported(null)} />;

  return (
    <AppShell page="documents">
      <AppHeader title="Mes documents" sub="Enregistrés dans votre compte">
        <Link className="btn btn-ghost btn-sm" href="/modeles"><IconSpan name="grid" />Modèles</Link>
        <Link className="btn btn-primary btn-sm" href="/createur?nouveau=1"><IconSpan name="plus" />Nouveau CV</Link>
      </AppHeader>
      <div className="bento">
        <section className="tile glass rise c4 self-start" id="import">
          <div className="card-head"><h3>Importer un CV</h3><span className="chip">PDF ou Word</span></div>
          <ImportPanel onRead={setImported} />
        </section>
        <section className="tile glass rise c8" style={{ '--d': '.08s' } as CSSProperties}>
          <div className="row-between" style={{ marginBottom: 14 }}>
            <div className="seg" role="group" aria-label="Filtrer">
              {FILTERS.map(([id, label]) => (<button key={id} type="button" aria-pressed={filter === id} onClick={() => setFilter(id)}>{label}</button>))}
            </div>
            <label className="field" style={{ minWidth: 200, flex: 1, maxWidth: 300 }}>
              <input type="search" placeholder="Rechercher un document" aria-label="Rechercher un document" value={query} onChange={(e) => setQuery(e.target.value)} />
            </label>
          </div>
          <div className="doc-grid">
            {list.map((d) => (
              <article key={d.id} className="doc">
                <div className="paper" aria-hidden="true"><CvFit cv={d.content} {...layoutOf(d.model)} accent={d.accent} photo={shownPhoto(d.id, d.photo)} /></div>
                <div><b>{d.name}</b><div className="small muted" suppressHydrationWarning>Modifié {ago(d.updatedAt)}</div></div>
                <div className="wrapline"><span className="chip">CV</span></div>
                <div className="wrapline">
                  <Link className="btn btn-ghost btn-sm" href={`/createur?cv=${d.id}`}>Ouvrir</Link>
                  <button className="btn btn-ghost btn-sm" type="button" onClick={() => setDialog({ kind: 'rename', doc: d })}>Renommer</button>
                  <button className="btn btn-ghost btn-sm" type="button" disabled={busy} onClick={() => duplicate(d)}>Dupliquer</button>
                  <button className="btn btn-ghost btn-sm" type="button" onClick={() => setDialog({ kind: 'delete', doc: d })}>Supprimer</button>
                </div>
              </article>
            ))}
            {found.map((l) => (
              <article key={l.id} className="doc">
                <div className="paper letter" aria-hidden="true"><p style={{ margin: 0, padding: 12, fontSize: 7, lineHeight: 1.5, color: '#1c2430', whiteSpace: 'pre-wrap', overflow: 'hidden', height: '100%' }}>{l.body.slice(0, 900)}</p></div>
                <div><b>Lettre — {l.company}</b><div className="small muted" suppressHydrationWarning>Modifiée {ago(l.updatedAt)}</div></div>
                <div className="wrapline"><span className="chip">Lettre</span></div>
                <div className="wrapline">
                  <Link className="btn btn-ghost btn-sm" href={`/lettres?lettre=${l.id}`}>Ouvrir</Link>
                  <button className="btn btn-ghost btn-sm" type="button" onClick={() => setDialog({ kind: 'delete-letter', letter: l })}>Supprimer</button>
                </div>
              </article>
            ))}
            {!list.length && !found.length && (query ? docs.length + letters.length > 0 : filter === 'cv' && letters.length > 0 && !docs.length) && <p className="muted">Aucun document ne correspond.</p>}
          </div>
          {filter === 'lettre' && !letters.length && (
            <EmptyState icon="mail" title="Aucune lettre" text="Les lettres que vous enregistrez apparaissent ici.">
              <Link className="btn btn-primary btn-sm" href="/lettres">Rédiger une lettre</Link>
            </EmptyState>
          )}
          {filter !== 'lettre' && !docs.length && (filter === 'cv' || !letters.length) && (
            <EmptyState icon="file" title="Aucun document" text="Créez votre premier CV : il sera enregistré automatiquement.">
              <Link className="btn btn-primary btn-sm" href="/createur?nouveau=1">Créer un CV</Link>
            </EmptyState>
          )}
        </section>
      </div>
      {dialog?.kind === 'rename' && (
        <Modal title="Renommer ce CV" onClose={() => setDialog(null)}>
          <form className="form" method="post" noValidate onSubmit={(e) => rename(e, dialog.doc)}>
            <label className="field">Nom du document<input name="name" defaultValue={dialog.doc.name} maxLength={LIMITS.docName} /></label>
            <button className="btn btn-primary" disabled={busy}>Renommer</button>
          </form>
        </Modal>
      )}
      {dialog?.kind === 'delete-letter' && (
        <Modal title="Supprimer cette lettre ?" onClose={() => setDialog(null)}>
          <p className="muted">La lettre pour {dialog.letter.company} sera effacée définitivement.</p>
          <div className="wrapline mt">
            <button className="btn btn-primary" type="button" disabled={busy} onClick={() => forget(dialog.letter)}>Supprimer</button>
          </div>
        </Modal>
      )}
      {dialog?.kind === 'delete' && (
        <Modal title="Supprimer ce CV ?" onClose={() => setDialog(null)}>
          <p className="muted">« {dialog.doc.name} » et ses versions précédentes seront effacés définitivement.</p>
          <div className="wrapline mt">
            <button className="btn btn-primary" type="button" disabled={busy} onClick={() => remove(dialog.doc)}>Supprimer</button>
          </div>
        </Modal>
      )}
    </AppShell>
  );
}
