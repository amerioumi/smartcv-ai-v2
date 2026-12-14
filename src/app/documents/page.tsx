import type { Metadata } from 'next';
import { listCvs } from '@/features/cv/store';
import { DocumentsScreen } from '@/features/documents/DocumentsScreen';
import { listLetters } from '@/features/letters/store';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Mes documents' };

export default async function Page() {
  const session = await requireUser('/documents');
  const [cvs, letters] = await Promise.all([listCvs(session.user.id), listLetters(session.user.id)]);
  return <DocumentsScreen initial={cvs} initialLetters={letters} />;
}
