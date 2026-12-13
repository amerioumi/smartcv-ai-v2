'use client';

import { useState, useSyncExternalStore, type FormEvent } from 'react';
import { applyAccountPreferences } from '@/features/account/actions';
import { useApp } from '@/ui/AppProvider';
import { AuthShell } from '@/ui/shells';
import { CodeInput, readCode } from './CodeInput';
import { authRequest, pendingEmail } from './request';
import { isCode, isEmail } from './validation';

const none = () => () => {};

export function VerifyEmailScreen() {
  const { toast } = useApp();
  const stored = useSyncExternalStore(none, pendingEmail, () => '');
  const [typed, setTyped] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [confirmed, setConfirmed] = useState(false);
  const email = stored || typed.trim();

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const otp = readCode(e.currentTarget);
    if (!isEmail(email)) return setError('Saisissez une adresse e-mail valide.');
    if (!isCode(otp)) return setError('Saisissez les 6 chiffres.');
    setError('');
    setBusy(true);
    const reply = await authRequest('/email-otp/verify-email', { email, otp });
    setBusy(false);
    if (!reply.ok) return setError(reply.error);
    await applyAccountPreferences();
    setConfirmed(true);
  }

  async function resend() {
    if (!isEmail(email)) return setError('Saisissez une adresse e-mail valide.');
    const reply = await authRequest('/email-otp/send-verification-otp', { email, type: 'email-verification' });
    toast(reply.ok ? 'Si un compte attend sa confirmation, un code vient d’être envoyé.' : reply.error);
  }

  return (
    <AuthShell solo>
      <section className="auth-card glass rise" aria-live="polite">
        {confirmed ? (
          <>
            <h1>C’est confirmé</h1>
            <p className="muted">Votre adresse e-mail est vérifiée.</p>
            {/* Rechargement complet : la session vient d'être ouverte. */}
            <div className="wrapline mt"><a className="btn btn-primary" href="/tableau-de-bord">Ouvrir le tableau de bord</a></div>
          </>
        ) : (
          <>
            <h1>Confirmez votre adresse</h1>
            <p className="muted">{stored ? <>Saisissez le code à 6 chiffres envoyé à <b>{stored}</b>.</> : 'Saisissez votre adresse et le code à 6 chiffres reçu.'}</p>
            <form className="form" method="post" noValidate onSubmit={submit}>
              {!stored && <label className="field">Adresse e-mail<input type="email" autoComplete="email" value={typed} onChange={(e) => setTyped(e.target.value)} /></label>}
              <CodeInput />
              <p className="error" role="alert">{error}</p>
              <button className="btn btn-primary" disabled={busy}>Vérifier</button>
              <button className="btn btn-ghost" type="button" onClick={resend}>Renvoyer un code</button>
            </form>
          </>
        )}
      </section>
    </AuthShell>
  );
}
