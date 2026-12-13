import type { Metadata } from 'next';
import { TemplatesScreen } from '@/features/templates/TemplatesScreen';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Modèles de CV' };

export default async function Page() {
  await requireUser('/modeles');
  return <TemplatesScreen />;
}
