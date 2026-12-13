'use client';

import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { useApp } from '@/ui/AppProvider';
import { PasswordField } from '@/ui/PasswordField';
import { AuthShell } from '@/ui/shells';
import { CodeInput, readCode } from './CodeInput';
import { isCode, isEmail } from './validation';

export function ResetScreen() {
  const { toast } = useApp();
  const [step, setStep] = useState(0);
  const [email, setEmail] = useState('camille.durand@example.com');
  const [error, setError] = useState('');

  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget, data = new FormData(form);
    if (step === 0) {
      const value = String(data.get('email'));
      if (!isEmail(value)) return setError('Saisissez une adresse e-mail valide.');
      setEmail(value);
    }
    if (step === 1 && !isCode(readCode(form))) return setError('Saisissez les 6 chiffres.');
    if (step === 2) {
      const a = String(data.get('a'));
      if (a.length < 8) return setError('Au moins 8 caractères.');
      if (a !== data.get('b')) return setError('Les deux saisies diffèrent.');
    }
    setError('');
    setStep(step + 1);
  }

  const message = <p className="error" role="alert">{error}</p>;
  return (
    <AuthShell solo>
      <section className="auth-card glass rise" aria-live="polite">
        {step === 0 && (<>
          <h1>Mot de passe oublié</h1>
          <p className="muted">Indiquez votre adresse : nous vous envoyons un code à 6 chiffres.</p>
          <form key={0} className="form" noValidate onSubmit={submit}>
            <label className="field">Adresse e-mail<input name="email" type="email" defaultValue={email} /></label>{message}<button className="btn btn-primary">Envoyer le code</button>
          </form>
        </>)}
        {step === 1 && (<>
          <h1>Vérifiez votre boîte mail</h1>
          <p className="muted">Code envoyé à <b>{email}</b> (simulation : tapez 6 chiffres au choix).</p>
          <form key={1} className="form" noValidate onSubmit={submit}>
            <CodeInput />{message}<button className="btn btn-primary">Vérifier</button>
            <button className="btn btn-ghost" type="button" onClick={() => toast('Un nouveau code vient d’être envoyé (simulation).')}>Renvoyer le code</button>
          </form>
        </>)}
        {step === 2 && (<>
          <h1>Nouveau mot de passe</h1>
          <p className="muted">Choisissez au moins 8 caractères.</p>
          <form key={2} className="form" noValidate onSubmit={submit}>
            <PasswordField label="Nouveau mot de passe" name="a" /><PasswordField label="Confirmation" name="b" />{message}<button className="btn btn-primary">Enregistrer</button>
          </form>
        </>)}
        {step === 3 && (<>
          <h1>C’est fait</h1>
          <p className="muted">Votre mot de passe a été modifié (simulation).</p>
          <div className="form"><Link className="btn btn-primary" href="/connexion">Se connecter</Link></div>
        </>)}
        {step < 3 && (<p className="small muted mt"><Link className="link" href="/connexion">Retour à la connexion</Link></p>)}
      </section>
    </AuthShell>
  );
}
