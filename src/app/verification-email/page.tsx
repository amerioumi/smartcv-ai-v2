import type { Metadata } from 'next';
import { VerifyEmailScreen } from '@/features/auth/VerifyEmailScreen';

export const metadata: Metadata = { title: 'Vérification de l’adresse e-mail' };

export default function Page() {
  return <VerifyEmailScreen />;
}
