'use client';

import { useState } from 'react';
import { plans } from '@/features/demo/data';
import { useApp } from '@/ui/AppProvider';
import { Icon } from '@/ui/icons';
import { Modal } from '@/ui/Modal';
import { AppHeader, AppShell } from '@/ui/shells';

type Cycle = 'month' | 'year';

/* Montants provisoires : aucun paiement n'est branché. */
const PRICES: Record<Cycle, string[]> = { month: ['0 €', '12 €', '24 €'], year: ['0 €', '120 €', '240 €'] };
const ROWS: [string, ...(string | boolean)[]][] = [
  ['CV', '1', 'Illimités', 'Illimités'], ['Modèles', '3', 'Tous', 'Tous'], ['Analyses ATS', '1 par mois', 'Illimitées', 'Illimitées'],
  ['Adaptation aux offres', false, true, true], ['Lettres de motivation', false, true, true], ['Suivi des candidatures', false, false, true],
  ['Préparation aux entretiens', false, false, true], ['CV en plusieurs langues', false, false, true],
];
const FAQ = [
  ['Puis-je annuler à tout moment ?', 'C’est le principe prévu : l’accès reste ouvert jusqu’à la fin de la période payée.'],
  ['Que deviennent mes CV si je reviens au gratuit ?', 'Ils seraient conservés et consultables ; seule la création serait limitée.'],
  ['Quels moyens de paiement ?', 'Non défini : aucun service de paiement n’est configuré à ce stade.'],
] as const;

const cell = (value: string | boolean) =>
  value === true ? <span role="img" aria-label="Inclus"><Icon name="check" /></span> : value === false ? <span className="muted" aria-label="Non inclus">—</span> : value;

export function PricingScreen() {
  const { toast } = useApp();
  const [cycle, setCycle] = useState<Cycle>('month');
  const [chosen, setChosen] = useState<number | null>(null);

  return (
    <AppShell page="tarifs">
      <AppHeader title="Tarifs et abonnements" sub="Montants provisoires, à confirmer avant lancement" />
      <div className="glass wrapline rise" style={{ display: 'inline-flex', padding: 8, borderRadius: 999, marginBottom: 'var(--gap)' }}>
        <div className="seg" role="group" aria-label="Facturation">
          <button type="button" aria-pressed={cycle === 'month'} onClick={() => setCycle('month')}>Mensuel</button>
          <button type="button" aria-pressed={cycle === 'year'} onClick={() => setCycle('year')}>Annuel · 2 mois offerts</button>
        </div>
      </div>
      <div className="plans">
        {plans.map((p, i) => (
          <article key={p.name} className={`plan glass spot${p.featured ? ' featured' : ''}`}>
            <div className="row-between"><h3>{p.name}</h3>{p.featured && <span className="chip">Recommandé</span>}</div>
            <div className="price">{PRICES[cycle][i]} <small>{i ? (cycle === 'month' ? 'par mois' : 'par an') : 'pour toujours'}</small></div>
            <ul>{p.items.map((x) => (<li key={x}><Icon name="check" />{x}</li>))}</ul>
            <button className={`btn ${p.featured ? 'btn-primary' : 'btn-ghost'}`} type="button" onClick={() => (i ? setChosen(i) : toast('Vous utilisez déjà le plan Découverte.'))}>
              {i ? `Choisir ${p.name}` : 'Plan actuel'}
            </button>
          </article>
        ))}
      </div>
      <div className="bento" style={{ marginTop: 'var(--gap)' }}>
        <section className="tile glass rise c8">
          <div className="card-head"><h3>Comparer les offres</h3></div>
          <div className="scroll-x">
            <table className="compare-table">
              <thead><tr><th scope="col">Fonction</th>{plans.map((p) => (<th key={p.name} scope="col">{p.name}</th>))}</tr></thead>
              <tbody>{ROWS.map(([label, ...values]) => (<tr key={label}><td>{label}</td>{values.map((v, i) => (<td key={i}>{cell(v)}</td>))}</tr>))}</tbody>
            </table>
          </div>
        </section>
        <section className="c4 rise" style={{ minWidth: 0 }}>
          <div className="faq">{FAQ.map(([question, answer], i) => (<details key={question} className="glass" open={i === 0}><summary>{question}</summary><p>{answer}</p></details>))}</div>
        </section>
      </div>
      {chosen !== null && (
        <Modal title={`Plan ${plans[chosen]!.name}`} onClose={() => setChosen(null)}>
          <div className="well row-between"><span>{cycle === 'month' ? 'Abonnement mensuel' : 'Abonnement annuel'}</span><b>{PRICES[cycle][chosen]}</b></div>
          <p className="muted small mt">Le paiement ne fait pas partie de la maquette : aucune carte n’est demandée.</p>
          <div className="wrapline mt"><button className="btn btn-primary" type="button" onClick={() => setChosen(null)}>J’ai compris</button></div>
        </Modal>
      )}
    </AppShell>
  );
}
