import type { Metadata } from 'next';
import { listSessions } from '@/features/account/actions';
import { getAccount } from '@/features/account/data';
import { ProfileScreen } from '@/features/profile/ProfileScreen';
import { usageSummary } from '@/server/ai/service';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Profil et paramètres' };

export default async function Page() {
  const session = await requireUser('/profil');
  const [account, sessions, usage] = await Promise.all([getAccount(session.user.id), listSessions(), usageSummary(session.user.id)]);
  return <ProfileScreen account={account} email={session.user.email} twoFactor={Boolean(session.user.twoFactorEnabled)} sessions={sessions} usage={usage} />;
}
