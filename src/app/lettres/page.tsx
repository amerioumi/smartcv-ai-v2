import type { Metadata } from 'next';
import { listCvs } from '@/features/cv/store';
import { LettersScreen } from '@/features/letters/LettersScreen';
import { listLetters } from '@/features/letters/store';
import { getProvider } from '@/server/ai/provider';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Lettres de motivation' };

export default async function Page({ searchParams }: { searchParams: Promise<{ lettre?: string }> }) {
  const session = await requireUser('/lettres');
  const [{ lettre }, docs, letters] = await Promise.all([searchParams, listCvs(session.user.id), listLetters(session.user.id)]);
  return <LettersScreen docs={docs} letters={letters} openId={lettre} simulated={getProvider().id === 'mock'} />;
}
