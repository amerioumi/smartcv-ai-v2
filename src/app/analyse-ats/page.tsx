import type { Metadata } from 'next';
import { AtsScreen } from '@/features/ats/AtsScreen';

export const metadata: Metadata = { title: 'Analyse ATS' };

export default function Page() {
  return <AtsScreen />;
}
