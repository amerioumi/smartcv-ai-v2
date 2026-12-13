import type { Metadata } from 'next';
import { SignupScreen } from '@/features/auth/SignupScreen';

export const metadata: Metadata = { title: 'Inscription' };

export default function Page() {
  return <SignupScreen />;
}
