'use client';

/* Demande à l'assistant : attente, erreur, et accord demandé au moment du premier envoi. */
import Link from 'next/link';
import { useRef, useState } from 'react';
import { setAiConsent } from '@/features/account/actions';
import { Modal } from '@/ui/Modal';
import type { AiMeta, AiResult } from './types';

export function useAi(simulated: boolean) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [again, setAgain] = useState<(() => void) | null>(null);
  const running = useRef(false);

  async function run<T>(label: string, work: () => Promise<AiResult<T>>, done: (data: T, meta: AiMeta) => void) {
    if (running.current) return;
    running.current = true;
    setBusy(label);
    setError('');
    const reply = await work().catch(() => ({ ok: false as const, code: 'NETWORK', error: 'Connexion impossible : vérifiez votre réseau.' }));
    running.current = false;
    setBusy('');
    if (reply.ok) return done(reply.data, reply.meta);
    if (reply.code === 'CONSENT') return setAgain(() => () => void run(label, work, done));
    setError(reply.error);
  }

  async function agree() {
    const next = again;
    setAgain(null);
    const reply = await setAiConsent(true);
    if (!reply.ok) return setError(reply.error);
    next?.();
  }

  const dialog = again && (
    <Modal title="Autoriser l’assistant" onClose={() => setAgain(null)}>
      <p className="muted">Pour vous répondre, l’assistant traite le titre, le résumé, les expériences, les formations (sans le nom des établissements) et les compétences de votre CV, ainsi que les textes que vous saisissez ici.</p>
      <p className="muted small mt">Votre nom, votre e-mail, votre téléphone, votre ville et votre photo ne sont pas transmis.</p>
      <p className="muted small mt">{simulated
        ? 'Aujourd’hui l’assistant est en simulation : rien ne quitte l’application.'
        : 'Ces textes sont envoyés à Anthropic (Claude), qui peut les traiter hors de l’Union européenne.'} <Link href="/confidentialite">En savoir plus</Link></p>
      <div className="wrapline mt">
        <button className="btn btn-primary" type="button" onClick={agree}>J’autorise</button>
        <button className="btn btn-ghost" type="button" onClick={() => setAgain(null)}>Pas maintenant</button>
      </div>
    </Modal>
  );
  return { busy, error, setError, run, dialog };
}
