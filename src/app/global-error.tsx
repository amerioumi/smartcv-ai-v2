'use client';

import '@/styles/fonts.css';
import '@/styles/core.css';
import '@/styles/horizon.css';
import '@/styles/pages.css';
import '@/styles/app.css';

/* Dernier recours : la mise en page racine a échoué, on ne dépend plus d'elle. */
export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="fr" data-theme="dark">
      <body>
        <div className="env" aria-hidden="true" />
        <div className="auth">
          <main id="contenu" className="auth-main solo">
            <section className="auth-card glass state">
              <span className="chip">Erreur 500</span>
              <h1>SmartCV AI est momentanément indisponible</h1>
              <p className="muted">Réessayez dans un instant.</p>
              <div className="wrapline"><button className="btn btn-primary" type="button" onClick={reset}>Réessayer</button></div>
            </section>
          </main>
        </div>
      </body>
    </html>
  );
}
