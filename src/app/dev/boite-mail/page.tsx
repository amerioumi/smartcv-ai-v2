import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { readOutbox } from '@/server/email/send';
import { isLocalDevelopment } from '@/server/local';
import { AuthShell } from '@/ui/shells';

export const metadata: Metadata = { title: 'Boîte e-mail de développement', robots: { index: false } };

/* Remplace l'envoi d'e-mails en local : aucun message ne quitte la machine. */
export default async function Page() {
  await connection();
  if (!isLocalDevelopment()) notFound();
  const mails = await readOutbox();
  return (
    <AuthShell solo>
      <section className="auth-card glass rise">
        <h1>Boîte e-mail de développement</h1>
        <p className="muted">Les messages de l’application arrivent ici, les plus récents en premier.</p>
        <div className="wrapline mt"><a className="btn btn-ghost btn-sm" href="/dev/boite-mail">Actualiser</a></div>
        <ul className="list mt">
          {mails.map((m, i) => (
            <li key={i} className="well">
              <b>{m.subject}</b>
              <p className="small muted">{m.to} · {new Date(m.date).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}</p>
              <p className="small mt" style={{ whiteSpace: 'pre-wrap' }}>{m.text}</p>
            </li>
          ))}
          {!mails.length && <li className="muted">Aucun message pour le moment.</li>}
        </ul>
      </section>
    </AuthShell>
  );
}
