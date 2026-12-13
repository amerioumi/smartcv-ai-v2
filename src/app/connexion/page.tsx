import type { Metadata } from 'next';
import { LoginScreen } from '@/features/auth/LoginScreen';

export const metadata: Metadata = { title: 'Connexion' };

export default function Page() {
  return <LoginScreen />;
}
