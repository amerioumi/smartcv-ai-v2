'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { CSSProperties } from 'react';
import { progress } from '@/features/demo/data';
import { CountUp } from '@/ui/CountUp';
import { IconSpan, type IconName } from '@/ui/icons';
import { LineChart } from '@/ui/LineChart';
import { Ring } from '@/ui/Ring';
import { AppHeader, AppShell } from '@/ui/shells';
import { Actions, Breakdown, Docs, Pipeline, Recos } from './widgets';

const delay = (d: string) => ({ '--d': d }) as CSSProperties;
const contents = { display: 'contents' } as const;
const KPIS: [IconName, number, string, string][] = [['arrow', 12, 'candidatures envoyées', '.1s'], ['user', 4, 'entretiens obtenus', '.13s'], ['file', 3, 'versions de CV', '.16s'], ['mail', 1, 'lettre de motivation', '.19s']];

export function DashboardScreen({ firstName }: { firstName: string }) {
  const router = useRouter();
  return (
    <AppShell page="dashboard">
      <AppHeader title={`Bonjour ${firstName}`} sub="Votre CV a gagné 3 points cette semaine.">
        <button className="iconbtn" type="button" aria-label="Notifications" onClick={() => router.push('/profil#notifications')}><IconSpan name="bell" /></button>
        <Link className="btn btn-primary btn-sm" href="/createur"><IconSpan name="plus" />Nouveau CV</Link>
      </AppHeader>

      <div className="dash">
        <section className="tile a-score glass spot rise">
          <div className="card-head"><h3>Score ATS</h3><span className="chip good"><IconSpan name="check" />+3</span></div>
          <Ring value={72} size={160} stroke={12} label="sur 100" />
          <span className="muted small">CV Designer produit senior · score simulé</span>
        </section>

        <section className="tile a-prog glass spot rise" style={delay('.05s')}>
          <div className="card-head"><h3>Progression</h3><span className="chip">8 dernières semaines</span></div>
          <LineChart data={progress} height={180} />
        </section>

        <div className="kpis">
          {KPIS.map(([icon, value, label, d]) => (
            <article key={label} className="kpi glass spot rise" style={delay(d)}><IconSpan name={icon} className="tile-ico" /><CountUp value={value} /><span>{label}</span></article>
          ))}
        </div>

        <section className="tile a-crit glass spot rise" style={delay('.12s')}>
          <div className="card-head"><h3>Critères</h3><span className="muted small">sur 100</span></div>
          <div data-list="breakdown"><Breakdown /></div>
        </section>

        <section className="tile a-reco glass spot rise" style={delay('.16s')}>
          <div className="card-head"><h3>Recommandations de l’IA</h3><Link className="btn btn-primary btn-sm" href="/createur"><IconSpan name="wand" />Corriger</Link></div>
          <div data-list="recos" style={contents}><Recos /></div>
        </section>

        <section className="tile a-docs glass spot rise" style={delay('.2s')}>
          <div className="card-head"><h3>Documents récents</h3><button className="chip" type="button" onClick={() => router.push('/documents')}>Tout voir</button></div>
          <div data-list="docs" style={contents}><Docs /></div>
        </section>

        <section className="tile a-pipe glass spot rise" style={delay('.24s')}>
          <div className="card-head"><h3>Candidatures</h3><span className="muted small">depuis septembre</span></div>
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
