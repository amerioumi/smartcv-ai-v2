'use client';

import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { CvFit } from '@/features/cv/CvPaper';
import type { Template } from '@/features/cv/model';
import { demoCv } from '@/features/demo/data';
import { EmptyState } from '@/features/states/EmptyState';
import { useApp } from '@/ui/AppProvider';
import { Icon, IconSpan } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { AppHeader, AppShell } from '@/ui/shells';

type Doc = { id: number; type: 'cv' | 'lettre'; name: string; meta: string; score?: number; tpl?: Template; color?: string };

const INITIAL: Doc[] = [
  { id: 1, type: 'cv', name: 'CV — Designer produit senior', meta: 'Modifié il y a 2 h', score: 72, tpl: 'colonne', color: '#1f5fd6' },
  { id: 2, type: 'lettre', name: 'Lettre — Studio Lumen', meta: 'Modifié hier' },
  { id: 3, type: 'cv', name: 'CV adapté — Product Designer', meta: 'Modifié lundi', score: 86, tpl: 'lateral', color: '#243043' },
  { id: 4, type: 'cv', name: 'CV — version anglaise', meta: 'Modifié le 28 novembre', score: 68, tpl: 'classique', color: '#243043' },
];
const FIELDS = [['Nom', 'Camille Durand'], ['Poste', 'Designer produit'], ['Adresse e-mail', 'camille.durand@example.com'], ['Expériences', '2 expériences reconnues'], ['Compétences', '4 compétences reconnues']] as const;
const FILTERS = [['all', 'Tous'], ['cv', 'CV'], ['lettre', 'Lettres']] as const;
const MAX_SIZE = 5 * 1048576;

/* Import de démonstration : le fichier reste sur l'appareil, seul son nom est lu (phase 4). */
function Import({ onImport }: { onImport: (name: string) => void }) {
  const { toast } = useApp();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<string | null>(null);
  const [progress, setProgress] = useState(0);
  const [over, setOver] = useState(false);

  const start = (name: string) => { setFile(name); setProgress(0); };
  const take = (chosen: File | undefined) => {
    if (!chosen) return;
    if (!/\.(pdf|docx?)$/i.test(chosen.name)) return toast('Format non pris en charge : choisissez un PDF ou un document Word.');
    if (chosen.size > MAX_SIZE) return toast('Fichier trop lourd : 5 Mo maximum.');
    start(chosen.name);
  };
  useEffect(() => {
    if (!file) return;
    const timer = setInterval(() => setProgress((p) => Math.min(100, p + 5)), 90);
    return () => clearInterval(timer);
  }, [file]);

  function submit(e: FormEvent) {
    e.preventDefault();
    onImport(file!);
    setFile(null);
    toast('CV ajouté à vos documents.');
  }

  return (
    <>
      <div
        data-import=""
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={(e) => { e.preventDefault(); setOver(false); }}
        onDrop={(e) => { e.preventDefault(); setOver(false); take(e.dataTransfer.files[0]); }}
      >
        {!file && (
          <>
            <button type="button" className={`drop${over ? ' over' : ''}`} style={{ width: '100%' }} onClick={() => input.current?.click()}>
              <Icon name="upload" className="big" /><b>Déposez votre CV ici</b><span className="small muted">ou cliquez pour choisir un fichier · 5 Mo maximum</span>
            </button>
            <p className="small muted mt">Maquette : le fichier reste sur votre appareil, seul son nom est affiché.</p>
            <button className="btn btn-ghost btn-sm mt" type="button" onClick={() => start('CV-Camille-Durand.pdf')}>Essayer avec un exemple</button>
          </>
        )}
        {file && progress < 100 && (
          <div className="well">
            <b>{file}</b>
            <p className="small muted">{progress < 35 ? 'Lecture du fichier…' : progress < 70 ? 'Reconnaissance des rubriques…' : 'Préparation de la vérification…'}</p>
            <div className="progress mt"><i style={{ width: `${progress}%` }} /></div>
          </div>
        )}
        {file && progress >= 100 && (
          <>
            <p className="chip good"><Icon name="check" />Analyse terminée (simulée)</p>
            <p className="small muted mt">Vérifiez les champs avant d’importer.</p>
            <form className="form mt" onSubmit={submit}>
              {FIELDS.map(([label, value]) => (<label key={label} className="field">{label}<input defaultValue={value} /></label>))}
              <div className="wrapline"><button className="btn btn-primary">Importer</button><button className="btn btn-ghost" type="button" onClick={() => setFile(null)}>Annuler</button></div>
            </form>
          </>
        )}
      </div>
      <input ref={input} type="file" accept=".pdf,.doc,.docx" hidden onChange={(e) => { take(e.target.files?.[0]); e.target.value = ''; }} />
    </>
  );
}

export function DocumentsScreen() {
  const { toast } = useApp();
  const [docs, setDocs] = useState(INITIAL);
  const [filter, setFilter] = useState<(typeof FILTERS)[number][0]>('all');
  const [query, setQuery] = useState('');
  const [removing, setRemoving] = useState<Doc | null>(null);
  const nextId = useRef(10);
  const list = docs.filter((d) => (filter === 'all' || d.type === filter) && d.name.toLowerCase().includes(query.toLowerCase()));

  const importDoc = (name: string) => {
    setDocs((all) => [{ id: nextId.current++, type: 'cv', name: `CV importé — ${name.replace(/\.\w+$/, '')}`, meta: 'À l’instant', score: 64, tpl: 'colonne', color: '#243043' }, ...all]);
    setFilter('all');
    setQuery('');
  };
  const duplicate = (doc: Doc) => {
    const copy = { ...doc, id: nextId.current++, name: `${doc.name} (copie)`, meta: 'À l’instant' };
    setDocs((all) => all.flatMap((d) => (d.id === doc.id ? [d, copy] : [d])));
  };

  return (
    <AppShell page="documents">
      <AppHeader title="Mes documents" sub="CV et lettres d’exemple">
        <Link className="btn btn-ghost btn-sm" href="/modeles"><IconSpan name="grid" />Modèles</Link>
        <Link className="btn btn-primary btn-sm" href="/createur"><IconSpan name="plus" />Nouveau CV</Link>
      </AppHeader>
      <div className="bento">
        <section className="tile glass rise c4 self-start" id="import">
          <div className="card-head"><h3>Importer un CV</h3><span className="chip">PDF ou Word</span></div>
          <Import onImport={importDoc} />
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
                {d.type === 'cv' ? (
                  <div className="paper" aria-hidden="true"><CvFit cv={demoCv} template={d.tpl!} accent={d.color!} /></div>
                ) : (
                  <div className="paper letter" aria-hidden="true">Madame, Monsieur,<br /><br />Votre annonce de designer produit a retenu mon attention : mon parcours m’a appris à partir de l’usage avant de dessiner.<br /><br />Je serais heureux d’en discuter avec vous.<br /><br />Camille Durand</div>
                )}
                <div><b>{d.name}</b><div className="small muted">{d.meta}</div></div>
                <div className="wrapline"><span className="chip">{d.score ? `ATS ${d.score}` : d.type === 'cv' ? 'CV' : 'Lettre'}</span></div>
                <div className="wrapline">
                  <Link className="btn btn-ghost btn-sm" href={d.type === 'cv' ? '/createur' : '/lettres'}>Ouvrir</Link>
                  <button className="btn btn-ghost btn-sm" type="button" onClick={() => duplicate(d)}>Dupliquer</button>
                  <button className="btn btn-ghost btn-sm" type="button" onClick={() => setRemoving(d)}>Supprimer</button>
                </div>
              </article>
            ))}
            {!list.length && docs.length > 0 && <p className="muted">Aucun document ne correspond.</p>}
          </div>
          {!docs.length && (
            <EmptyState icon="file" title="Aucun document" text="Créez un CV ou importez celui que vous avez déjà.">
              <Link className="btn btn-primary btn-sm" href="/createur">Créer un CV</Link>
            </EmptyState>
          )}
        </section>
      </div>
      {removing && (
        <Modal title="Supprimer ce document ?" onClose={() => setRemoving(null)}>
          <p className="muted">« {removing.name} » sera retiré de la liste.</p>
          <div className="wrapline mt">
            <button className="btn btn-primary" type="button" onClick={() => { setDocs((all) => all.filter((d) => d.id !== removing.id)); setRemoving(null); toast('Document supprimé.'); }}>Supprimer</button>
          </div>
        </Modal>
      )}
    </AppShell>
  );
}
