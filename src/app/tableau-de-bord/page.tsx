import type { Metadata } from 'next';
import { getAccount } from '@/features/account/data';
import { DashboardScreen } from '@/features/dashboard/DashboardScreen';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Tableau de bord' };

export default async function Page() {
  const session = await requireUser('/tableau-de-bord');
  const { firstName } = await getAccount(session.user.id);
  return <DashboardScreen firstName={firstName} />;
}
