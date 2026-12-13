import type { Metadata } from 'next';
import { TwoFactorScreen } from '@/features/auth/TwoFactorScreen';
import { safeNext } from '@/lib/routes';

export const metadata: Metadata = { title: 'Double authentification' };

export default async function Page({ searchParams }: { searchParams: Promise<{ suite?: string }> }) {
  return <TwoFactorScreen next={safeNext((await searchParams).suite)} />;
}
