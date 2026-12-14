import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PrintCv } from '@/features/cv/PrintCv';
import { CvError, getCv, getPhotoImage } from '@/features/cv/store';
import { requireUser } from '@/server/auth/session';

type Props = { params: Promise<{ id: string }> };

async function load({ params }: Props) {
  const { id } = await params;
  const session = await requireUser('/documents');
  try {
    const doc = await getCv(session.user.id, id);
    /* La photo est incluse dans la page : le générateur de PDF n'a rien d'autre à charger. */
    const photo = doc.photo?.shown ? `data:image/jpeg;base64,${(await getPhotoImage(session.user.id, id)).toString('base64')}` : undefined;
    return { ...doc, image: photo };
  }
  catch (error) { if (error instanceof CvError) notFound(); throw error; }
}

/* Le titre de la page devient celui du document PDF. */
export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: { absolute: (await load(props)).name }, robots: { index: false } };
}

export default async function Page(props: Props) {
  const doc = await load(props);
  return <PrintCv cv={doc.content} model={doc.model} accent={doc.accent} photo={doc.image} />;
}
