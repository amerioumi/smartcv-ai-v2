'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type CSSProperties, type FormEvent } from 'react';
import { IconSpan } from '@/ui/icons';
import { PasswordField } from '@/ui/PasswordField';
import { Ring } from '@/ui/Ring';
import { AuthShell } from '@/ui/shells';
import { isEmail } from './validation';

export function LoginScreen() {
  const router = useRouter();
  const [error, setError] = useState('');
  function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    if (!isEmail(String(data.get('email')))) return setError('Saisissez une adresse e-mail valide.');
    if (!data.get('password')) return setError('Saisissez votre mot de passe.');
    setError('');
    router.push('/tableau-de-bord');
  }
  return (
    <AuthShell>
      <section className="auth-card glass rise">
        <h1>Ravi de vous revoir</h1>
        <p className="muted">Reprenez votre CV là où vous l’aviez laissé.</p>
        <form className="form" noValidate onSubmit={submit}>
          <label className="field">Adresse e-mail<input name="email" type="email" autoComplete="off" defaultValue="camille.durand@example.com" /></label>
          <PasswordField label="Mot de passe" name="password" placeholder="Saisissez n’importe quoi : rien n’est envoyé" />
          <div className="row-between"><label className="check-line"><input type="checkbox" defaultChecked />Rester connecté</label><Link className="link" href="/mot-de-passe">Mot de passe oublié ?</Link></div>
          <p className="error" role="alert">{error}</p>
          <button className="btn btn-primary" type="submit">Se connecter</button>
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
