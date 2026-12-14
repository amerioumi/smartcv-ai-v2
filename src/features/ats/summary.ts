/* Ce que le tableau de bord montre des analyses : la dernière, et son évolution pour le même document. */
import 'server-only';
import type { Reco } from '@/features/dashboard/widgets';
import { GROUPS, POINTS } from './engine';
import { getAnalysis, listAnalyses } from './store';

export type DashboardAts = {
  technical: number; delta: number | null; label: string; cvId: string | null;
  progress: { l: string; v: number }[]; criteria: [string, number][]; recos: Reco[];
};

export async function dashboardAnalysis(userId: string): Promise<DashboardAts | null> {
  const history = await listAnalyses(userId);
  const last = history[0];
  if (!last) return null;
  const same = history.filter((h) => (last.cvId ? h.cvId === last.cvId : !h.cvId && h.label === last.label));
  const { result } = await getAnalysis(userId, last.id);
  const todo = result.rules.filter((r) => r.status !== 'ok').sort((a, b) => b.weight * (1 - POINTS[b.status]) - a.weight * (1 - POINTS[a.status]));
  const short = (iso: string) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'Europe/Paris' });
  return {
    technical: last.technical, label: last.label, cvId: last.cvId,
    delta: same[1] ? last.technical - same[1].technical : null,
    progress: same.slice(0, 8).reverse().map((h) => ({ l: short(h.createdAt), v: h.technical })),
    criteria: [...result.groups.map(([g, v]) => [GROUPS[g].label, v] as [string, number]), ['Contenu', result.content]],
    recos: todo.length ? todo.slice(0, 3).map((r) => ({ kind: 'warn' as const, title: r.title, text: r.advice ?? r.detail })) : [{ kind: 'good' as const, title: 'Rien à signaler', text: 'Toutes les règles sont acquises.' }],
  };
}
