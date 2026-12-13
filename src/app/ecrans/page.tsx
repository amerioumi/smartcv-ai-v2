import type { Metadata } from 'next';
import { ReviewScreen } from '@/features/review/ReviewScreen';

export const metadata: Metadata = { title: 'Revue des écrans', robots: { index: false } };

export default function Page() {
  return <ReviewScreen />;
}
