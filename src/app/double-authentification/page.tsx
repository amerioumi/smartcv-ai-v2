import type { Metadata } from 'next';
import { CodeScreen } from '@/features/auth/CodeScreen';

export const metadata: Metadata = { title: 'Double authentification' };

export default function Page() {
  return <CodeScreen title="Double authentification" intro="Saisissez le code à 6 chiffres reçu pour cette nouvelle connexion." done="Cet appareil est reconnu." resend="Un nouveau code vient d’être envoyé (simulation)." />;
}
