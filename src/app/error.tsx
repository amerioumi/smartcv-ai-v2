'use client';

import Link from 'next/link';
import { StatusScreen } from '@/features/states/StatusScreen';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <StatusScreen icon="alert" chip="Erreur 500" title="Un incident est survenu" text={`Votre travail n’est pas en cause. Réessayez dans un instant.${error.digest ? ` Référence : ${error.digest}.` : ''}`}>
      <button className="btn btn-primary" type="button" onClick={reset}>Réessayer</button>
      <Link className="btn btn-ghost" href="/">Accueil</Link>
    </StatusScreen>
  );
}
