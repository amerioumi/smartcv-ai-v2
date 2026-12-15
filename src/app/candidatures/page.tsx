import type { Metadata } from 'next';
import { ApplicationsScreen } from '@/features/applications/ApplicationsScreen';
import { listApplications, listEvents } from '@/features/applications/store';
import { listCvs } from '@/features/cv/store';
import { listLetters } from '@/features/letters/store';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Candidatures' };

export default async function Page({ searchParams }: { searchParams: Promise<{ ouvrir?: string }> }) {
  const session = await requireUser('/candidatures');
  const userId = session.user.id;
  const [{ ouvrir }, apps, events, docs, letters] = await Promise.all([searchParams, listApplications(userId), listEvents(userId), listCvs(userId), listLetters(userId)]);
  return (
    <ApplicationsScreen
      initial={apps} events={events} openId={ouvrir}
      cvs={docs.map((d) => ({ id: d.id, name: d.name }))} letters={letters.map((l) => ({ id: l.id, company: l.company, role: l.role }))}
    />
  );
}
