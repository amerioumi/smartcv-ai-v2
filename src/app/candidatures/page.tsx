import type { Metadata } from 'next';
import { PipelineScreen } from '@/features/pipeline/PipelineScreen';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Candidatures' };

export default async function Page() {
  await requireUser('/candidatures');
  return <PipelineScreen />;
}
