import type { Metadata } from 'next';
import { AdaptationScreen } from '@/features/adaptation/AdaptationScreen';
import { listCvs } from '@/features/cv/store';
import { getProvider } from '@/server/ai/provider';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Adaptation à une offre' };

export default async function Page() {
  const session = await requireUser('/adaptation');
  return <AdaptationScreen docs={await listCvs(session.user.id)} simulated={getProvider().id === 'mock'} />;
}
