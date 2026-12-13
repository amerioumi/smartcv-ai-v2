import type { Metadata } from 'next';
import { LettersScreen } from '@/features/letters/LettersScreen';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Lettres de motivation' };

export default async function Page() {
  await requireUser('/lettres');
  return <LettersScreen />;
}
