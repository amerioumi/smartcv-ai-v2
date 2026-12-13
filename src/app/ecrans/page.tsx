import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { ReviewScreen } from '@/features/review/ReviewScreen';
import { isLocalDevelopment } from '@/server/local';

export const metadata: Metadata = { title: 'Revue des écrans', robots: { index: false } };

export default async function Page() {
  await connection();
  if (!isLocalDevelopment()) notFound();
  return <ReviewScreen />;
}
