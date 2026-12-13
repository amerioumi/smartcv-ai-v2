'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useApp } from '@/ui/AppProvider';
import { AuthShell } from '@/ui/shells';
import { CodeInput, readCode } from './CodeInput';
import { isCode } from './validation';

type Props = { title: string; intro: string; done: string; resend: string };

/* Saisie d'un code : vérification de l'e-mail et double authentification. Simulé jusqu'à la phase 2. */
export function CodeScreen({ title, intro, done, resend }: Props) {
  const { toast } = useApp();
  const [error, setError] = useState('');
  const [ok, setOk] = useState(false);

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!isCode(readCode(e.currentTarget))) return setError('Saisissez les 6 chiffres.');
    setError('');
    setOk(true);
  }

  return (
    <AuthShell solo>
      <section className="auth-card glass rise" aria-live="polite">
        {ok ? (
          <>
            <h1>C’est confirmé</h1>
            <p className="muted">{done}</p>
            <div className="wrapline mt"><Link className="btn btn-primary" href="/tableau-de-bord">Ouvrir le tableau de bord</Link></div>
          </>
        ) : (
          <>
            <h1>{title}</h1>
            <p className="muted">{intro} (Simulation : tapez 6 chiffres au choix.)</p>
            <form className="form" noValidate onSubmit={submit}>
              <CodeInput />
              <p className="error" role="alert">{error}</p>
              <button className="btn btn-primary">Vérifier</button>
              <button className="btn btn-ghost" type="button" onClick={() => toast(resend)}>Renvoyer un code</button>
            </form>
          </>
        )}
      </section>
    </AuthShell>
  );
}
