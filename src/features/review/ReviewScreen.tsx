'use client';

import Link from 'next/link';
import { useState } from 'react';
import { EmptyState } from '@/features/states/EmptyState';
import { AiConsentModal, AiFailure, AiLoading, AiQuota } from '@/features/states/ai';
import { useApp } from '@/ui/AppProvider';
import { AppHeader, AppShell } from '@/ui/shells';

const GROUPS: [string, [string, string][]][] = [
  ['Les 15 écrans validés', [
    ['/', 'Accueil'], ['/connexion', 'Connexion'], ['/inscription', 'Inscription'], ['/mot-de-passe', 'Mot de passe oublié'], ['/tableau-de-bord', 'Tableau de bord'],
    ['/createur', 'Créateur de CV'], ['/documents', 'Documents'], ['/analyse-ats', 'Analyse ATS'], ['/adaptation', 'Adaptation'], ['/lettres', 'Lettres'],
    ['/candidatures', 'Candidatures'], ['/entretiens', 'Entretiens'], ['/modeles', 'Modèles'], ['/tarifs', 'Tarifs'], ['/profil', 'Profil'],
  ]],
  ['Écrans ajoutés', [
    ['/verification-email', 'Vérification e-mail'], ['/double-authentification', 'Double authentification'], ['/mentions-legales', 'Mentions légales'],
    ['/conditions-utilisation', 'Conditions d’utilisation'], ['/confidentialite', 'Confidentialité'], ['/cookies', 'Cookies'], ['/dev/boite-mail', 'Boîte e-mail de développement'],
  ]],
  ['Pages d’erreur et de service', [
    ['/adresse-inexistante', 'Page introuvable (404)'], ['/acces-refuse', 'Accès refusé (403)'], ['/hors-ligne', 'Hors ligne'], ['/maintenance', 'Maintenance'],
  ]],
];

/* Page de revue pour la validation : elle sera retirée avant la mise en production. */
export function ReviewScreen() {
  const { toast } = useApp();
  const [consent, setConsent] = useState(false);
  const states: [string, React.ReactNode][] = [
    ['Chargement', <AiLoading key="l" />],
    ['Aucun document', <EmptyState key="e" icon="file" title="Aucun document" text="Créez un CV ou importez celui que vous avez déjà."><Link className="btn btn-primary btn-sm" href="/createur">Créer un CV</Link></EmptyState>],
    ['Échec de l’IA', <AiFailure key="f" onRetry={() => toast('Nouvelle tentative (simulation).')} />],
    ['Quota atteint', <AiQuota key="q" />],
  ];
  return (
    <AppShell page="ecrans">
      <AppHeader title="Revue des écrans" sub="Page temporaire, pour la validation de la phase 1">
        <button className="btn btn-primary btn-sm" type="button" onClick={() => setConsent(true)}>Consentement IA</button>
      </AppHeader>
      <div className="bento">
        {GROUPS.map(([title, links]) => (
          <section key={title} className="tile glass rise c12">
            <div className="card-head"><h3>{title}</h3></div>
            <div className="review-links">{links.map(([href, label]) => (<Link key={href} className="btn btn-ghost btn-sm" href={href} prefetch={false}>{label}</Link>))}</div>
          </section>
        ))}
        {states.map(([title, content]) => (
          <section key={title} className="tile glass rise c6">
            <div className="card-head"><h3>{title}</h3></div>
            {content}
          </section>
        ))}
      </div>
      {consent && <AiConsentModal onClose={() => setConsent(false)} onAccept={() => { setConsent(false); toast('Accord enregistré (simulation).'); }} />}
    </AppShell>
  );
}
