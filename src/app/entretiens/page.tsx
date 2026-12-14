import type { Metadata } from 'next';
import { listCvs } from '@/features/cv/store';
import { InterviewScreen } from '@/features/interview/InterviewScreen';
import { listInterviews } from '@/features/interview/store';
import { getProvider } from '@/server/ai/provider';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Préparation aux entretiens' };

export default async function Page() {
  const session = await requireUser('/entretiens');
  const [docs, history] = await Promise.all([listCvs(session.user.id), listInterviews(session.user.id)]);
  return <InterviewScreen docs={docs} history={history} simulated={getProvider().id === 'mock'} />;
}
