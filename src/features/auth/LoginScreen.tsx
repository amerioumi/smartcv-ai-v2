'use client';

import { reloadTo } from '@/lib/navigate';
import Link from 'next/link';
import { useState, type CSSProperties, type FormEvent } from 'react';
import { IconSpan } from '@/ui/icons';
import { PasswordField } from '@/ui/PasswordField';
import { Ring } from '@/ui/Ring';
import { AuthShell } from '@/ui/shells';
import { applyAccountPreferences } from '@/features/account/actions';
import { authRequest, rememberEmail } from './request';
import { isEmail } from './validation';

export function LoginScreen({ next }: { next: string }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get('email')).trim();
    const password = String(data.get('password'));
    if (!isEmail(email)) return setError('Saisissez une adresse e-mail valide.');
    if (!password) return setError('Saisissez votre mot de passe.');
    setError('');
    setBusy(true);
    const reply = await authRequest('/sign-in/email', { email, password, rememberMe: data.get('remember') === 'on' });
    if (!reply.ok) {
      if (reply.code === 'EMAIL_NOT_VERIFIED') {
        rememberEmail(email);
        return reloadTo('/verification-email');
      }
      setBusy(false);
      return setError(reply.error);
    }
    if (reply.data.twoFactorRedirect) return reloadTo(`/double-authentification?suite=${encodeURIComponent(next)}`);
    await applyAccountPreferences();
    reloadTo(next);
  }
  return (
    <AuthShell>
      <section className="auth-card glass rise">
        <h1>Ravi de vous revoir</h1>
        <p className="muted">Reprenez votre CV là où vous l’aviez laissé.</p>
        <form className="form" method="post" noValidate onSubmit={submit}>
          <label className="field">Adresse e-mail<input name="email" type="email" autoComplete="username" placeholder="vous@example.com" /></label>
          <PasswordField label="Mot de passe" name="password" placeholder="Votre mot de passe" autoComplete="current-password" />
          <div className="row-between"><label className="check-line"><input type="checkbox" name="remember" defaultChecked />Rester connecté</label><Link className="link" href="/mot-de-passe">Mot de passe oublié ?</Link></div>
          <p className="error" role="alert">{error}</p>
          <button className="btn btn-primary" type="submit" disabled={busy}>Se connecter</button>
        </form>
        <p className="small muted mt">Pas encore de compte ? <Link className="link" href="/inscription">Créer un compte</Link></p>
      </section>
      <aside className="auth-side glass spot rise" style={{ '--d': '.1s' } as CSSProperties}>
        <h2>Votre prochaine candidature commence ici.</h2>
        <div className="well row-between"><Ring value={72} size={128} stroke={11} label="Score ATS" /><div style={{ flex: 1, minWidth: 180 }}><b>CV — Designer produit senior</b><p className="muted small">Exemple fictif : encore 14 points à prendre.</p></div></div>
        <ul className="list">
          <li className="row"><IconSpan name="target" className="tile-ico" /><span className="grow"><b>Adaptez à chaque offre</b><span>Les écarts apparaissent en clair.</span></span></li>
          <li className="row"><IconSpan name="mail" className="tile-ico" /><span className="grow"><b>Écrivez vos lettres</b><span>Vous gardez le dernier mot.</span></span></li>
        </ul>
      </aside>
    </AuthShell>
  );
}
