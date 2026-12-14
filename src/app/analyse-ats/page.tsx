import type { Metadata } from 'next';
import { AtsScreen } from '@/features/ats/AtsScreen';
import { getAnalysis, listAnalyses } from '@/features/ats/store';
import { listCvs } from '@/features/cv/store';
import { requireUser } from '@/server/auth/session';

export const metadata: Metadata = { title: 'Analyse ATS' };

export default async function Page() {
  const session = await requireUser('/analyse-ats');
  const [history, docs] = await Promise.all([listAnalyses(session.user.id), listCvs(session.user.id)]);
  const latest = history[0] ? await getAnalysis(session.user.id, history[0].id) : null;
  return <AtsScreen cvs={docs.map((d) => ({ id: d.id, name: d.name }))} history={history} latest={latest} />;
}
