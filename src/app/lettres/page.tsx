import type { Metadata } from 'next';
import { LettersScreen } from '@/features/letters/LettersScreen';

export const metadata: Metadata = { title: 'Lettres de motivation' };

export default function Page() {
  return <LettersScreen />;
}
