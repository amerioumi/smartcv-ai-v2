import type { Metadata } from 'next';
import { StatusScreen } from '@/features/states/StatusScreen';

export const metadata: Metadata = { title: 'Hors ligne' };

export default function Page() {
  return <StatusScreen icon="layers" chip="Hors ligne" title="Pas de connexion internet" text="Vérifiez votre réseau, puis réessayez."><a className="btn btn-primary" href="/tableau-de-bord">Réessayer</a></StatusScreen>;
}
