import Link from 'next/link';
import { StatusScreen } from '@/features/states/StatusScreen';

export default function NotFound() {
  return (
    <StatusScreen icon="search" chip="Erreur 404" title="Page introuvable" text="Cette adresse n’existe pas ou le document a été déplacé.">
      <Link className="btn btn-primary" href="/tableau-de-bord">Tableau de bord</Link>
      <Link className="btn btn-ghost" href="/">Accueil</Link>
    </StatusScreen>
  );
}
