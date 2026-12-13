import type { Metadata } from 'next';
import { DocumentsScreen } from '@/features/documents/DocumentsScreen';

export const metadata: Metadata = { title: 'Mes documents' };

export default function Page() {
  return <DocumentsScreen />;
}
