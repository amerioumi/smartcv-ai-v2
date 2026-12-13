import type { Metadata } from 'next';
import { StatusScreen } from '@/features/states/StatusScreen';

export const metadata: Metadata = { title: 'Maintenance' };

export default function Page() {
  // eslint-disable-next-line @next/next/no-html-link-for-pages -- un rechargement complet est voulu pour sortir de la maintenance
  return <StatusScreen icon="wand" chip="Maintenance" title="Nous revenons très vite" text="SmartCV AI est en cours de mise à jour. Vos documents sont conservés."><a className="btn btn-primary" href="/">Réessayer</a></StatusScreen>;
}
