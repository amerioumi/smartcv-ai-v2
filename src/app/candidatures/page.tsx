import type { Metadata } from 'next';
import { PipelineScreen } from '@/features/pipeline/PipelineScreen';

export const metadata: Metadata = { title: 'Candidatures' };

export default function Page() {
  return <PipelineScreen />;
}
