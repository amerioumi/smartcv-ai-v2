import type { Metadata } from 'next';
import { listCvs } from '@/features/cv/store';
import { DocumentsScreen } from '@/features/documents/DocumentsScreen';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Mes documents' };

export default async function Page() {
  const session = await requireUser('/documents');
  return <DocumentsScreen initial={await listCvs(session.user.id)} />;
}
