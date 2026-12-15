import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { SignupScreen } from '@/features/auth/SignupScreen';
import { inviteRequired } from '@/server/auth/invite';
import { getSession } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Créer un compte' };

export default async function Page() {
  if (await getSession()) redirect('/tableau-de-bord');
  return <SignupScreen inviteRequired={inviteRequired()} />;
}
