'use client';

/* Lettres : générées à partir d'un CV, modifiables, enregistrées et exportables. */
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { MAX_LETTER } from '@/features/ai/limits';
import { useAi } from '@/features/ai/useAi';
import type { CvDoc } from '@/features/cv/store';
import { EmptyState } from '@/features/states/EmptyState';
import { useApp } from '@/ui/AppProvider';
import { IconSpan } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { AppHeader, AppShell } from '@/ui/shells';
import { generateLetter, removeLetter, saveLetter } from './actions';
import { countWords, type Length, type Tone } from './compose';
import type { LetterDoc } from './store';

const TONES: [Tone, string][] = [['sobre', 'Sobre'], ['chaleureux', 'Chaleureux'], ['direct', 'Direct']];
const LENGTHS: [Length, string][] = [['courte', 'Courte'], ['complete', 'Complète']];

export function LettersScreen({ docs, letters, openId, simulated }: { docs: CvDoc[]; letters: LetterDoc[]; openId?: string; simulated: boolean }) {
  const router = useRouter();
  const { toast } = useApp();
  const ai = useAi(simulated);
  const opened = letters.find((l) => l.id === openId);
  /* Le texte de départ de la feuille ne change plus ensuite : React ne doit pas réécrire ce qui est saisi. */
  const [initial] = useState(opened?.body ?? '');
  const [id, setId] = useState<string | null>(opened?.id ?? null);
  const [cvId, setCvId] = useState((opened?.cvId && docs.some((d) => d.id === opened.cvId) ? opened.cvId : docs[0]?.id) ?? '');
  const [company, setCompany] = useState(opened?.company ?? '');
  const [role, setRole] = useState(opened?.role ?? '');
  const [who, setWho] = useState('');
  const [why, setWhy] = useState('');
  const [offer, setOffer] = useState('');
  const [tone, setTone] = useState<Tone>((opened?.tone as Tone) ?? 'sobre');
  const [length, setLength] = useState<Length>((opened?.length as Length) ?? 'complete');
  const [text, setText] = useState(initial);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState<'export' | 'replace' | 'delete' | null>(null);
  const sheet = useRef<HTMLDivElement>(null);

  /* La feuille est modifiable : son contenu vit dans le DOM, l'état n'en garde qu'une copie. */
  const show = (value: string) => { sheet.current!.textContent = value; setText(value); };

  function generate() {
    setDialog(null);
    if (!company.trim() || !role.trim()) return ai.setError('Indiquez l’entreprise et le poste.');
    void ai.run('letter', () => generateLetter({ cvId, company, role, who, why, offer, tone, length }), (data) => {
      show(data.text);
      setId(null);
      setDirty(true);
      if (data.removed) toast(`${data.removed} phrase(s) retirée(s) : elles affirmaient plus que votre CV.`);
    });
  }
  const submit = (e: FormEvent) => { e.preventDefault(); if (dirty && text.trim()) setDialog('replace'); else generate(); };

  async function save(): Promise<string | null> {
    setSaving(true);
    const reply = await saveLetter({ id, cvId: cvId || null, company, role, tone, length, body: sheet.current!.innerText });
    setSaving(false);
    if (!reply.ok) { toast(reply.error); return null; }
    setId(reply.data.id);
    setDirty(false);
    router.replace(`/lettres?lettre=${reply.data.id}`, { scroll: false });
    router.refresh();
    return reply.data.id;
  }

  async function download(format: 'pdf' | 'word') {
    setDialog(null);
    /* Le fichier est produit depuis la lettre enregistrée. */
    const saved = dirty || !id ? await save() : id;
    if (!saved) return;
    const response = await fetch(`/api/letters/${saved}/${format}`).catch(() => null);
    if (!response?.ok) return toast(response ? await response.text() : 'Connexion impossible : vérifiez votre réseau.');
    const link = document.createElement('a');
    link.href = URL.createObjectURL(await response.blob());
    link.download = `Lettre — ${company}.${format === 'pdf' ? 'pdf' : 'docx'}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  }

  async function remove() {
    setDialog(null);
    const reply = await removeLetter(id!);
    if (!reply.ok) return toast(reply.error);
    setId(null);
    setDirty(false);
    show('');
    router.replace('/lettres', { scroll: false });
    router.refresh();
    toast('Lettre supprimée.');
  }

  function open(letter: LetterDoc) {
    setId(letter.id);
    setCompany(letter.company);
    setRole(letter.role);
    setTone(letter.tone as Tone);
    setLength(letter.length as Length);
    if (letter.cvId && docs.some((d) => d.id === letter.cvId)) setCvId(letter.cvId);
    show(letter.body);
    setDirty(false);
    router.replace(`/lettres?lettre=${letter.id}`, { scroll: false });
  }

  const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(sheet.current!.innerText) : Promise.reject(new Error('indisponible')))
    .then(() => toast('Copié dans le presse-papiers.'), () => toast('Copie impossible ici : sélectionnez le texte.'));

  return (
    <AppShell page="lettres">
      <AppHeader title="Lettres de motivation" sub="Un brouillon fondé sur votre parcours">
        <button className="btn btn-ghost btn-sm" type="button" disabled={!text.trim()} onClick={copy}><IconSpan name="file" />Copier</button>
        <button className="btn btn-primary btn-sm" type="button" disabled={!text.trim()} onClick={() => setDialog('export')}><IconSpan name="down" />Exporter</button>
      </AppHeader>
      {!docs.length && !letters.length ? (
        <section className="glass rise" style={{ padding: 24, borderRadius: 30 }}>
          <EmptyState icon="mail" title="Aucun CV pour l’instant" text="La lettre s’appuie sur un de vos CV."><Link className="btn btn-primary btn-sm" href="/createur">Créer un CV</Link></EmptyState>
        </section>
      ) : (
        <div className="bento">
          <div className="stack-v c4 self-start">
            <section className="tile glass rise">
              <div className="card-head"><h3>Paramètres</h3></div>
              <form className="form" onSubmit={submit}>
                <label className="field">CV de départ<select value={cvId} onChange={(e) => setCvId(e.target.value)}>{docs.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></label>
                <label className="field">Entreprise<input value={company} maxLength={100} onChange={(e) => setCompany(e.target.value)} /></label>
                <label className="field">Poste<input value={role} maxLength={100} onChange={(e) => setRole(e.target.value)} /></label>
                <label className="field">Destinataire<input value={who} maxLength={100} placeholder="Madame, Monsieur" onChange={(e) => setWho(e.target.value)} /></label>
                <label className="field">Ce qui vous attire (facultatif)<textarea rows={3} maxLength={600} value={why} onChange={(e) => setWhy(e.target.value)} /></label>
                <label className="field">Texte de l’annonce (facultatif)<textarea rows={3} maxLength={8000} value={offer} onChange={(e) => setOffer(e.target.value)} /></label>
                <div className="choice">
                  <span className="small muted">Ton</span>
                  <div className="seg" role="group" aria-label="Ton">
                    {TONES.map(([key, label]) => (<button key={key} type="button" aria-pressed={tone === key} onClick={() => setTone(key)}>{label}</button>))}
                  </div>
                </div>
                <div className="choice">
                  <span className="small muted">Longueur</span>
                  <div className="seg" role="group" aria-label="Longueur">
                    {LENGTHS.map(([key, label]) => (<button key={key} type="button" aria-pressed={length === key} onClick={() => setLength(key)}>{label}</button>))}
                  </div>
                </div>
                <p className="error" role="alert">{ai.error}</p>
                <button className="btn btn-primary" type="submit" disabled={!docs.length || Boolean(ai.busy)}><IconSpan name="wand" />{ai.busy ? 'Rédaction…' : 'Générer la lettre'}</button>
              </form>
            </section>
            {letters.length > 0 && (
              <section className="tile glass rise" style={{ '--d': '.06s', padding: 10 } as CSSProperties}>
                <ul className="list qlist" aria-label="Lettres enregistrées">
                  {letters.map((l) => (
                    <li key={l.id}><button className="row" type="button" aria-current={l.id === id} onClick={() => open(l)}><span className="small">{l.company} · {l.role}</span></button></li>
                  ))}
                </ul>
              </section>
            )}
          </div>
          <section className="c8 rise" style={{ '--d': '.08s', minWidth: 0 } as CSSProperties}>
            <div
              ref={sheet}
              className="sheet"
              contentEditable="plaintext-only"
              suppressContentEditableWarning
              role="textbox"
              aria-multiline="true"
              aria-label="Texte de la lettre, modifiable"
              data-placeholder="Remplissez les paramètres puis générez la lettre, ou écrivez-la ici."
              onInput={(e) => { const value = e.currentTarget.innerText; if (value.length > MAX_LETTER) toast('La lettre est trop longue pour être enregistrée.'); setText(value); setDirty(true); }}
            >
              {initial}
            </div>
            <div className="glass wrapline mt" style={{ padding: '10px 16px', borderRadius: 24, justifyContent: 'space-between' }}>
              <span className="small muted">{countWords(text)} mots{dirty && text.trim() ? ' · non enregistrée' : ''}</span>
              <span className="small muted">{simulated ? 'Assistant en simulation' : 'Rédigé avec Claude'} · relisez avant d’envoyer</span>
              <div className="wrapline">
                <button className="btn btn-ghost btn-sm" type="button" disabled={!text.trim() || saving} onClick={() => void save().then((saved) => saved && toast('Lettre enregistrée.'))}><IconSpan name="check" />{saving ? 'Enregistrement…' : 'Enregistrer'}</button>
                {id && <button className="btn btn-ghost btn-sm" type="button" onClick={() => setDialog('delete')}>Supprimer</button>}
              </div>
            </div>
          </section>
        </div>
      )}
      {ai.dialog}
      {dialog === 'export' && (
        <Modal title="Exporter la lettre" onClose={() => setDialog(null)}>
          <p className="muted small">La lettre est enregistrée, puis produite au format choisi.</p>
          <div className="wrapline mt">
            <button className="btn btn-primary" type="button" onClick={() => download('pdf')}>PDF</button>
            <button className="btn btn-ghost" type="button" onClick={() => download('word')}>Word</button>
          </div>
        </Modal>
      )}
      {dialog === 'replace' && (
        <Modal title="Remplacer le texte ?" onClose={() => setDialog(null)}>
          <p className="muted">Le texte affiché n’est pas enregistré. Il sera remplacé par la nouvelle lettre.</p>
          <div className="wrapline mt"><button className="btn btn-primary" type="button" onClick={generate}>Remplacer</button><button className="btn btn-ghost" type="button" onClick={() => setDialog(null)}>Garder mon texte</button></div>
        </Modal>
      )}
      {dialog === 'delete' && (
        <Modal title="Supprimer la lettre ?" onClose={() => setDialog(null)}>
          <p className="muted">Cette suppression est définitive.</p>
          <div className="wrapline mt"><button className="btn btn-primary" type="button" onClick={remove}>Supprimer</button><button className="btn btn-ghost" type="button" onClick={() => setDialog(null)}>Annuler</button></div>
        </Modal>
      )}
    </AppShell>
  );
}
