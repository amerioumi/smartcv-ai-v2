import type { Metadata } from 'next';
import { getAccount } from '@/features/account/data';
import { dashboardAnalysis } from '@/features/ats/summary';
import { listCvs } from '@/features/cv/store';
import { ago } from '@/features/cv/time';
import { DashboardScreen } from '@/features/dashboard/DashboardScreen';
import { listApplications, listEvents } from '@/features/applications/store';
import { statsOf } from '@/features/applications/model';
import { listLetters } from '@/features/letters/store';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Tableau de bord' };

export default async function Page() {
  const session = await requireUser('/tableau-de-bord');
  const [{ firstName }, docs, letters, apps, events] = await Promise.all([getAccount(session.user.id), listCvs(session.user.id), listLetters(session.user.id), listApplications(session.user.id), listEvents(session.user.id)]);
  const recent = docs.slice(0, 4).map((d) => ({ id: d.id, name: d.name, meta: `Modifié ${ago(d.updatedAt)}` }));
  return <DashboardScreen firstName={firstName} recent={recent} count={docs.length} letters={letters.length} ats={await dashboardAnalysis(session.user.id)} apps={statsOf(apps, events)} />;
}
