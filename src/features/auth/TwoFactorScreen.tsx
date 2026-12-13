'use client';

import { reloadTo } from '@/lib/navigate';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { applyAccountPreferences } from '@/features/account/actions';
import { AuthShell } from '@/ui/shells';
import { CodeInput, readCode } from './CodeInput';
import { authRequest } from './request';
import { isCode } from './validation';

/* Second facteur : code de l'application d'authentification, ou code de secours. */
export function TwoFactorScreen({ next }: { next: string }) {
  const [backup, setBackup] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = backup ? String(new FormData(e.currentTarget).get('backup')).trim() : readCode(e.currentTarget);
    if (backup ? !code : !isCode(code)) return setError(backup ? 'Saisissez un code de secours.' : 'Saisissez les 6 chiffres.');
    setError('');
    setBusy(true);
    const reply = await authRequest(backup ? '/two-factor/verify-backup-code' : '/two-factor/verify-totp', { code });
    if (!reply.ok) {
      setBusy(false);
      return setError(reply.error);
    }
    await applyAccountPreferences();
    reloadTo(next);
  }

  return (
    <AuthShell solo>
      <section className="auth-card glass rise">
        <h1>Double authentification</h1>
        <p className="muted">{backup ? 'Saisissez l’un de vos codes de secours. Il ne servira qu’une fois.' : 'Saisissez le code à 6 chiffres affiché par votre application d’authentification.'}</p>
        <form className="form" method="post" noValidate onSubmit={submit}>
          {backup ? <label className="field">Code de secours<input name="backup" autoComplete="off" /></label> : <CodeInput />}
          <p className="error" role="alert">{error}</p>
          <button className="btn btn-primary" disabled={busy}>Vérifier</button>
          <button className="btn btn-ghost" type="button" onClick={() => { setBackup(!backup); setError(''); }}>{backup ? 'Utiliser mon application' : 'Utiliser un code de secours'}</button>
        </form>
        <p className="small muted mt"><Link className="link" href="/connexion">Retour à la connexion</Link></p>
      </section>
    </AuthShell>
  );
}
