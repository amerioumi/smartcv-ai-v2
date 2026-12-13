import type { Metadata } from 'next';
import { TemplatesScreen } from '@/features/templates/TemplatesScreen';

export const metadata: Metadata = { title: 'Modèles de CV' };

export default function Page() {
  return <TemplatesScreen />;
}
