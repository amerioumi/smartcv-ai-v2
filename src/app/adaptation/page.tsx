import type { Metadata } from 'next';
import { AdaptationScreen } from '@/features/adaptation/AdaptationScreen';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Adaptation à une offre' };

export default async function Page() {
  await requireUser('/adaptation');
  return <AdaptationScreen />;
}
