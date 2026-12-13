import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PrintCv } from '@/features/cv/PrintCv';
import { CvError, getCv } from '@/features/cv/store';
import { requireUser } from '@/server/auth/session';

type Props = { params: Promise<{ id: string }> };

async function load({ params }: Props) {
  const { id } = await params;
  const session = await requireUser('/documents');
  try { return await getCv(session.user.id, id); }
  catch (error) { if (error instanceof CvError) notFound(); throw error; }
}

/* Le titre de la page devient celui du document PDF. */
export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: { absolute: (await load(props)).name }, robots: { index: false } };
}

export default async function Page(props: Props) {
  const doc = await load(props);
  return <PrintCv cv={doc.content} model={doc.model} accent={doc.accent} />;
}
