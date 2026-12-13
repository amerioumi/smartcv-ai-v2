import type { Metadata } from 'next';
import { CodeScreen } from '@/features/auth/CodeScreen';

export const metadata: Metadata = { title: 'Vérification de l’adresse e-mail' };

export default function Page() {
  return <CodeScreen title="Confirmez votre adresse" intro="Nous avons envoyé un code à 6 chiffres à votre adresse e-mail." done="Votre adresse e-mail est vérifiée." resend="Un nouveau code vient d’être envoyé (simulation)." />;
}
