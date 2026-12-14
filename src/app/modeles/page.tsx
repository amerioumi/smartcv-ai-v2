import type { Metadata } from 'next';
import { shownPhoto } from '@/features/cv/photo';
import { listCvs } from '@/features/cv/store';
import { TemplatesScreen } from '@/features/templates/TemplatesScreen';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Modèles de CV' };

/* Les aperçus montrent votre dernier CV ; sans CV, un exemple. */
export default async function Page() {
  const session = await requireUser('/modeles');
  const [latest] = await listCvs(session.user.id);
  return <TemplatesScreen own={latest?.content} photo={latest && shownPhoto(latest.id, latest.photo)} />;
}
