import type { Metadata } from 'next';
import { DocumentsScreen } from '@/features/documents/DocumentsScreen';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Mes documents' };

export default async function Page() {
  await requireUser('/documents');
  return <DocumentsScreen />;
}
