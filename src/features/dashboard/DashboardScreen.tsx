'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { CSSProperties } from 'react';
import type { DashboardAts } from '@/features/ats/summary';
import { CountUp } from '@/ui/CountUp';
import { IconSpan, type IconName } from '@/ui/icons';
import { LineChart } from '@/ui/LineChart';
import { Ring } from '@/ui/Ring';
import { AppHeader, AppShell } from '@/ui/shells';
import { Actions, Breakdown, Pipeline, RecentDocs, Recos } from './widgets';

const delay = (d: string) => ({ '--d': d }) as CSSProperties;
const contents = { display: 'contents' } as const;
/* CV, analyses et lettres sont réels ; les candidatures et leurs entretiens arrivent dans la phase suivante. */
const kpis = (count: number, letters: number): [IconName, number, string, string][] => [['arrow', 12, 'candidatures (exemple)', '.1s'], ['user', 4, 'entretiens (exemple)', '.13s'], ['file', count, 'CV enregistrés', '.16s'], ['mail', letters, letters > 1 ? 'lettres enregistrées' : 'lettre enregistrée', '.19s']];

type Recent = { id: string; name: string; meta: string };

export function DashboardScreen({ firstName, recent, count, letters, ats }: { firstName: string; recent: Recent[]; count: number; letters: number; ats: DashboardAts | null }) {
  const router = useRouter();
  return (
    <AppShell page="dashboard">
      <AppHeader title={`Bonjour ${firstName}`} sub={count ? `${count} CV enregistré${count > 1 ? 's' : ''} dans votre compte.` : 'Créez votre premier CV pour commencer.'}>
        <button className="iconbtn" type="button" aria-label="Notifications" onClick={() => router.push('/profil#notifications')}><IconSpan name="bell" /></button>
        <Link className="btn btn-primary btn-sm" href="/createur?nouveau=1"><IconSpan name="plus" />Nouveau CV</Link>
      </AppHeader>

      <div className="dash">
        <section className="tile a-score glass spot rise">
          <div className="card-head"><h3>Score ATS</h3>{ats && ats.delta !== null && <span className={`chip ${ats.delta < 0 ? 'warn' : 'good'}`}><IconSpan name={ats.delta < 0 ? 'alert' : 'check'} />{ats.delta > 0 ? '+' : ''}{ats.delta}</span>}</div>
          <Ring value={ats?.technical ?? 0} size={160} stroke={12} label="sur 100" />
          <span className="muted small">{ats ? `Compatibilité technique · ${ats.label}` : 'Aucune analyse pour l’instant'}</span>
        </section>

        <section className="tile a-prog glass spot rise" style={delay('.05s')}>
          <div className="card-head"><h3>Progression</h3>{ats && <Link className="chip" href="/analyse-ats">Historique</Link>}</div>
          {ats && ats.progress.length > 1 ? <LineChart data={ats.progress} height={180} /> : <p className="muted small">La courbe apparaît à partir de deux analyses du même document.</p>}
        </section>

        <div className="kpis">
          {kpis(count, letters).map(([icon, value, label, d]) => (
            <article key={label} className="kpi glass spot rise" style={delay(d)}><IconSpan name={icon} className="tile-ico" /><CountUp value={value} /><span>{label}</span></article>
          ))}
        </div>

        <section className="tile a-crit glass spot rise" style={delay('.12s')}>
          <div className="card-head"><h3>Critères</h3>{ats && <span className="muted small">sur 100</span>}</div>
          {ats ? <div data-list="breakdown" className="wide-labels"><Breakdown data={ats.criteria} /></div> : <p className="muted small">Les critères s’affichent après une première analyse.</p>}
        </section>

        <section className="tile a-reco glass spot rise" style={delay('.16s')}>
          <div className="card-head"><h3>Recommandations</h3><Link className="btn btn-primary btn-sm" href={ats?.cvId ? `/createur?cv=${ats.cvId}` : '/analyse-ats'}><IconSpan name={ats ? 'edit' : 'scan'} />{ats ? 'Corriger' : 'Analyser un CV'}</Link></div>
          <div data-list="recos" style={contents}>{ats ? <Recos items={ats.recos} /> : <p className="muted small">Lancez une analyse pour recevoir des recommandations.</p>}</div>
        </section>

        <section className="tile a-docs glass spot rise" style={delay('.2s')}>
          <div className="card-head"><h3>Documents récents</h3><button className="chip" type="button" onClick={() => router.push('/documents')}>Tout voir</button></div>
          <div data-list="docs" style={contents}>
            {recent.length ? <RecentDocs docs={recent} /> : <p className="muted small">Aucun document pour l’instant.</p>}
          </div>
        </section>

        <section className="tile a-pipe glass spot rise" style={delay('.24s')}>
          <div className="card-head"><h3>Candidatures</h3><span className="muted small">exemple</span></div>
          <div data-list="pipeline" style={contents}><Pipeline /></div>
        </section>

        <section className="tile a-next glass spot rise" style={delay('.28s')}>
          <div className="card-head"><h3>Prochain entretien</h3></div>
          <div className="date"><div className="day"><small>déc.</small><b className="num">17</b></div><div><b>Studio Lumen</b><div className="muted small">Jeudi, 14 h · entreprise fictive</div></div></div>
          <button className="btn btn-ghost btn-sm" type="button" onClick={() => router.push('/entretiens')}>Préparer l’entretien</button>
        </section>

        <section className="tile a-quick glass spot rise" style={delay('.32s')}>
          <div className="card-head"><h3>Actions rapides</h3></div>
          <div data-list="actions" style={contents}><Actions /></div>
        </section>
      </div>
    </AppShell>
  );
}
