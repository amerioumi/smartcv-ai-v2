import type { Metadata } from 'next';
import Link from 'next/link';
import { StatusScreen } from '@/features/states/StatusScreen';

export const metadata: Metadata = { title: 'Accès refusé' };

export default function Page() {
  return <StatusScreen icon="alert" chip="Erreur 403" title="Accès refusé" text="Votre compte ne permet pas d’ouvrir cette page."><Link className="btn btn-primary" href="/connexion">Se connecter</Link><Link className="btn btn-ghost" href="/">Accueil</Link></StatusScreen>;
}
