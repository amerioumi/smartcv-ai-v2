import type { Metadata } from 'next';
import { InterviewScreen } from '@/features/interview/InterviewScreen';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Préparation aux entretiens' };

export default async function Page() {
  await requireUser('/entretiens');
  return <InterviewScreen />;
}
