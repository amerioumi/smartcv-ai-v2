import type { Metadata } from 'next';
import { AtsScreen } from '@/features/ats/AtsScreen';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Analyse ATS' };

export default async function Page() {
  await requireUser('/analyse-ats');
  return <AtsScreen />;
}
