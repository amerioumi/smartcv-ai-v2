import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CvError } from '@/features/cv/store';
import { getLetter } from '@/features/letters/store';
import { requireUser } from '@/server/auth/session';

type Props = { params: Promise<{ id: string }> };

async function load({ params }: Props) {
  const { id } = await params;
  const session = await requireUser('/lettres');
  try { return await getLetter(session.user.id, id); }
  catch (error) { if (error instanceof CvError) notFound(); throw error; }
}

export async function generateMetadata(props: Props): Promise<Metadata> {
  return { title: { absolute: `Lettre — ${(await load(props)).company}` }, robots: { index: false } };
}

export default async function Page(props: Props) {
  const doc = await load(props);
  return <main className="print-root print-letter" data-ready="">{doc.body}</main>;
}
