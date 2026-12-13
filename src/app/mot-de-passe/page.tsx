import type { Metadata } from 'next';
import { ResetScreen } from '@/features/auth/ResetScreen';

export const metadata: Metadata = { title: 'Mot de passe oublié' };

export default function Page() {
  return <ResetScreen />;
}
