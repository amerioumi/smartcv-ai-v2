'use client';

import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
import { useApp } from '@/ui/AppProvider';
import { IconSpan } from '@/ui/icons';
import { AppHeader, AppShell } from '@/ui/shells';
import { countWords, writeLetter, type Length, type Letter, type Tone } from './write';

const DEFAULTS: Letter = { company: 'Studio Lumen', role: 'Product Designer senior', who: '', why: 'votre attention portée à l’accessibilité' };
const INITIAL_TEXT = writeLetter(DEFAULTS, 'sobre', 'complete');
const TONES: [Tone, string][] = [['sobre', 'Sobre'], ['chaleureux', 'Chaleureux'], ['direct', 'Direct']];
const LENGTHS: [Length, string][] = [['courte', 'Courte'], ['complete', 'Complète']];

export function LettersScreen() {
  const { toast } = useApp();
  const form = useRef<HTMLFormElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const typing = useRef<ReturnType<typeof setInterval>>(undefined);
  const [tone, setTone] = useState<Tone>('sobre');
  const [length, setLength] = useState<Length>('complete');
  const [words, setWords] = useState(() => countWords(INITIAL_TEXT));
  const [error, setError] = useState('');
  useEffect(() => () => clearInterval(typing.current), []);

  /* La feuille est modifiable par la personne : son contenu vit dans le DOM, pas dans l'état React. */
  const show = (text: string) => { sheet.current!.textContent = text; setWords(countWords(text)); };

  function generate(nextTone: Tone, nextLength: Length) {
    const values = Object.fromEntries(new FormData(form.current!)) as unknown as Letter;
    if (!values.company.trim() || !values.role.trim()) return setError('Indiquez l’entreprise et le poste.');
    setError('');
    const text = writeLetter(values, nextTone, nextLength);
    clearInterval(typing.current);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return show(text);
    let i = 0;
    typing.current = setInterval(() => {
      i += 9;
      show(text.slice(0, i));
      if (i >= text.length) clearInterval(typing.current);
    }, 16);
  }

  const submit = (e: FormEvent) => { e.preventDefault(); generate(tone, length); };
  const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(sheet.current!.innerText) : Promise.reject(new Error('indisponible')))
    .then(() => toast('Copié dans le presse-papiers.'), () => toast('Copie impossible ici : sélectionnez le texte.'));

  return (
    <AppShell page="lettres">
      <AppHeader title="Lettres de motivation" sub="Un brouillon fondé sur votre parcours">
        <button className="btn btn-ghost btn-sm" type="button" onClick={copy}><IconSpan name="file" />Copier</button>
        <button className="btn btn-primary btn-sm" type="button" onClick={() => toast('L’export PDF arrivera avec la phase 3.')}><IconSpan name="down" />Exporter</button>
      </AppHeader>
      <div className="bento">
        <section className="tile glass rise c4 self-start">
          <div className="card-head"><h3>Paramètres</h3></div>
          <form ref={form} className="form" onSubmit={submit}>
            <label className="field">Entreprise<input name="company" defaultValue={DEFAULTS.company} /></label>
            <label className="field">Poste<input name="role" defaultValue={DEFAULTS.role} /></label>
            <label className="field">Destinataire<input name="who" placeholder="Madame, Monsieur" /></label>
            <label className="field">Ce qui vous attire (facultatif)<textarea name="why" rows={3} defaultValue={DEFAULTS.why} /></label>
            <div>
              <span className="small muted">Ton</span>
              <div className="seg mt" role="group" aria-label="Ton">
                {TONES.map(([id, label]) => (<button key={id} type="button" aria-pressed={tone === id} onClick={() => { setTone(id); generate(id, length); }}>{label}</button>))}
              </div>
            </div>
            <div>
              <span className="small muted">Longueur</span>
              <div className="seg mt" role="group" aria-label="Longueur">
                {LENGTHS.map(([id, label]) => (<button key={id} type="button" aria-pressed={length === id} onClick={() => { setLength(id); generate(tone, id); }}>{label}</button>))}
              </div>
            </div>
            <p className="error" role="alert">{error}</p>
            <button className="btn btn-primary" type="submit"><IconSpan name="wand" />Générer la lettre</button>
          </form>
        </section>
        <section className="c8 rise" style={{ '--d': '.08s', minWidth: 0 } as CSSProperties}>
          <div
            ref={sheet}
            className="sheet"
            contentEditable
            suppressContentEditableWarning
            role="textbox"
            aria-multiline="true"
            aria-label="Texte de la lettre, modifiable"
            onInput={(e) => { clearInterval(typing.current); setWords(countWords(e.currentTarget.textContent ?? '')); }}
          >
            {INITIAL_TEXT}
          </div>
          <div className="glass wrapline mt" style={{ padding: '10px 16px', borderRadius: 999, justifyContent: 'space-between' }}>
            <span className="small muted">{words} mots</span>
            <span className="small muted">Génération simulée · relisez avant d’envoyer</span>
          </div>
        </section>
      </div>
    </AppShell>
  );
}
