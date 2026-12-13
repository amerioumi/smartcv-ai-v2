import type { Metadata } from 'next';
import { InterviewScreen } from '@/features/interview/InterviewScreen';

export const metadata: Metadata = { title: 'Préparation aux entretiens' };

export default function Page() {
  return <InterviewScreen />;
}
