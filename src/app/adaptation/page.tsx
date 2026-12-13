import type { Metadata } from 'next';
import { AdaptationScreen } from '@/features/adaptation/AdaptationScreen';

export const metadata: Metadata = { title: 'Adaptation à une offre' };

export default function Page() {
  return <AdaptationScreen />;
}
