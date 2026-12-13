import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LoginScreen } from '@/features/auth/LoginScreen';
import { safeNext } from '@/lib/routes';
import { getSession } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Connexion' };

export default async function Page({ searchParams }: { searchParams: Promise<{ suite?: string }> }) {
  const next = safeNext((await searchParams).suite);
  if (await getSession()) redirect(next);
  return <LoginScreen next={next} />;
}
