'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type CSSProperties, type FormEvent } from 'react';
import { steps } from '@/features/demo/data';
import { PasswordField } from '@/ui/PasswordField';
import { AuthShell } from '@/ui/shells';
import { authRequest, rememberEmail } from './request';
import { isEmail, passwordStrength, STRENGTH } from './validation';

export function SignupScreen({ inviteRequired = false }: { inviteRequired?: boolean }) {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const level = passwordStrength(password);
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const name = String(data.get('nom')).trim();
    const email = String(data.get('email')).trim();
    if (!name) return setError('Indiquez votre nom.');
    if (!isEmail(email)) return setError('Saisissez une adresse e-mail valide.');
    if (password.length < 8) return setError('Le mot de passe doit contenir au moins 8 caractères.');
    if (!data.get('cgu')) return setError('Acceptez les conditions pour continuer.');
    setError('');
    setBusy(true);
    const inviteCode = String(data.get('invitation') ?? '').trim();
    if (inviteRequired && !inviteCode) return setError('Saisissez votre code d’invitation.');
    const reply = await authRequest('/sign-up/email', { name, email, password, acceptTerms: true, ...(inviteRequired ? { inviteCode } : {}) });
    if (!reply.ok) {
      setBusy(false);
      return setError(reply.error);
    }
    rememberEmail(email);
    router.push('/verification-email');
  }
  return (
    <AuthShell>
      <section className="auth-card glass rise">
        <h1>Créez votre compte</h1>
        <p className="muted">Gratuit pour commencer, sans carte bancaire.</p>
        <form className="form" method="post" noValidate onSubmit={submit}>
          <label className="field">Prénom et nom<input name="nom" autoComplete="name" placeholder="Camille Durand" /></label>
          <label className="field">Adresse e-mail<input name="email" type="email" autoComplete="email" placeholder="vous@example.com" /></label>
          {inviteRequired && (<label className="field">Code d’invitation<input name="invitation" autoComplete="off" placeholder="Fourni par la personne qui vous invite" /></label>)}
          <PasswordField label="Mot de passe" name="password" placeholder="8 caractères minimum" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} />
          <div className="strength" aria-hidden="true">
            {[0, 1, 2, 3].map((i) => (<i key={i} style={i < level ? { background: level < 3 ? 'var(--warn)' : 'var(--good)' } : undefined} />))}
          </div>
          <span className="small muted" data-level="" aria-live="polite">{password ? STRENGTH[level] : 'Robustesse du mot de passe'}</span>
          <label className="check-line">
            <input type="checkbox" name="cgu" />
            {/* Un seul élément, pour garder la mise en page d'un texte simple. */}
            <span>J’accepte les <Link href="/conditions-utilisation" target="_blank">conditions d’utilisation</Link> et la <Link href="/confidentialite" target="_blank">politique de confidentialité</Link>.</span>
          </label>
          <p className="error" role="alert">{error}</p>
          <button className="btn btn-primary" type="submit" disabled={busy}>Créer mon compte</button>
        </form>
        <p className="small muted mt">Déjà inscrit ? <Link className="link" href="/connexion">Se connecter</Link></p>
      </section>
      <aside className="auth-side glass spot rise" style={{ '--d': '.1s' } as CSSProperties}>
        <h2>Trois étapes, sans page blanche.</h2>
        <ul className="list">
          {steps.map(([title, text], i) => (<li key={title} className="row"><span className="num-dot">{i + 1}</span><span className="grow"><b>{title}</b><span>{text}</span></span></li>))}
        </ul>
        {/* Bloc vide présent dans la maquette : il participe à la répartition verticale. */}
        <div />
        <p className="small muted">Vos documents vous appartiennent et restent supprimables à tout moment.</p>
      </aside>
    </AuthShell>
  );
}
