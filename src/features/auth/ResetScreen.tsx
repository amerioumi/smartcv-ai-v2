'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useApp } from '@/ui/AppProvider';
import { PasswordField } from '@/ui/PasswordField';
import { AuthShell } from '@/ui/shells';
import { CodeInput, readCode } from './CodeInput';
import { authRequest } from './request';
import { isCode, isEmail } from './validation';

export function ResetScreen() {
  const { toast } = useApp();
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const fail = (message: string) => { setBusy(false); setError(message); };
  const advance = () => { setBusy(false); setError(''); setStep((s) => s + 1); };

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, data = new FormData(form);
    if (step === 0) {
      const value = String(data.get('email')).trim();
      if (!isEmail(value)) return setError('Saisissez une adresse e-mail valide.');
      setBusy(true);
      const reply = await authRequest('/email-otp/request-password-reset', { email: value });
      /* Trop de demandes pour cette adresse, peut-être par quelqu'un d'autre : un code déjà reçu reste valable. */
      if (!reply.ok && reply.code !== 'RATE_LIMITED') return fail(reply.error);
      setEmail(value);
      if (!reply.ok) toast('Trop de demandes de code. Si vous en avez reçu un il y a moins de 10 minutes, saisissez-le.');
    } else if (step === 1) {
      const otp = readCode(form);
      if (!isCode(otp)) return setError('Saisissez les 6 chiffres.');
      setBusy(true);
      const reply = await authRequest('/email-otp/check-verification-otp', { email, type: 'forget-password', otp });
      if (!reply.ok) return fail(reply.error);
      setCode(otp);
    } else {
      const a = String(data.get('a'));
      if (a.length < 8) return setError('Au moins 8 caractères.');
      if (a !== data.get('b')) return setError('Les deux saisies diffèrent.');
      setBusy(true);
      const reply = await authRequest('/email-otp/reset-password', { email, otp: code, password: a });
      if (!reply.ok) return fail(reply.error);
    }
    advance();
  }

  async function resend() {
    const reply = await authRequest('/email-otp/request-password-reset', { email });
    toast(reply.ok ? 'Si un compte existe, un nouveau code vient d’être envoyé.' : reply.error);
  }

  const message = <p className="error" role="alert">{error}</p>;
  return (
    <AuthShell solo>
      <section className="auth-card glass rise" aria-live="polite">
        {step === 0 && (<>
          <h1>Mot de passe oublié</h1>
          <p className="muted">Indiquez votre adresse : nous vous envoyons un code à 6 chiffres.</p>
          <form key={0} className="form" method="post" noValidate onSubmit={submit}>
            <label className="field">Adresse e-mail<input name="email" type="email" defaultValue={email} /></label>{message}<button className="btn btn-primary" disabled={busy}>Envoyer le code</button>
          </form>
        </>)}
        {step === 1 && (<>
          <h1>Vérifiez votre boîte mail</h1>
          <p className="muted">Si un compte existe pour <b>{email}</b>, un code vient d’y être envoyé.</p>
          <form key={1} className="form" method="post" noValidate onSubmit={submit}>
            <CodeInput />{message}<button className="btn btn-primary" disabled={busy}>Vérifier</button>
            <button className="btn btn-ghost" type="button" onClick={resend}>Renvoyer le code</button>
          </form>
        </>)}
        {step === 2 && (<>
          <h1>Nouveau mot de passe</h1>
          <p className="muted">Choisissez au moins 8 caractères.</p>
          <form key={2} className="form" method="post" noValidate onSubmit={submit}>
            <PasswordField label="Nouveau mot de passe" name="a" autoComplete="new-password" /><PasswordField label="Confirmation" name="b" autoComplete="new-password" />{message}<button className="btn btn-primary" disabled={busy}>Enregistrer</button>
          </form>
        </>)}
        {step === 3 && (<>
          <h1>C’est fait</h1>
          <p className="muted">Votre mot de passe a été modifié. Vos autres appareils ont été déconnectés.</p>
          <div className="form"><Link className="btn btn-primary" href="/connexion">Se connecter</Link></div>
        </>)}
        {step < 3 && (<p className="small muted mt"><Link className="link" href="/connexion">Retour à la connexion</Link></p>)}
      </section>
    </AuthShell>
  );
}
