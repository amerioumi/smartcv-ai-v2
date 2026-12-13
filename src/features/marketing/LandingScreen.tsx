'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import type { CSSProperties } from 'react';
import { CvFit } from '@/features/cv/CvPaper';
import type { Template } from '@/features/cv/model';
import { Breakdown, Pipeline } from '@/features/dashboard/widgets';
import { demoCv, faq, plans, progress, steps } from '@/features/demo/data';
import { Icon, IconSpan } from '@/ui/icons';
import { Lens } from '@/ui/Lens';
import { LineChart } from '@/ui/LineChart';
import { Ring } from '@/ui/Ring';
import { Brand, Env } from '@/ui/shells';
import { ToolButtons } from '@/ui/ToolButtons';

const delay = (d: string) => ({ '--d': d }) as CSSProperties;
const TEMPLATES: [Template, string, string][] = [['colonne', 'Colonne', '#1f5fd6'], ['classique', 'Classique', '#243043'], ['lateral', 'Latéral', '#243043']];
const LEGAL = [['/mentions-legales', 'Mentions légales'], ['/conditions-utilisation', 'Conditions d’utilisation'], ['/confidentialite', 'Confidentialité'], ['/cookies', 'Cookies']] as const;

export function LandingScreen() {
  const router = useRouter();
  return (
    <>
      <Env />
      <header className="wrap" style={{ position: 'sticky', top: 0, zIndex: 40 }}>
        <Lens as="nav" className="topnav glass lens">
          <Brand />
          <div className="links"><a href="#fonctions">Fonctionnalités</a><a href="#parcours">Parcours</a><a href="#modeles">Modèles</a><a href="#tarifs">Tarifs</a></div>
          <div className="tools" data-tools=""><ToolButtons /><Link className="btn btn-ghost btn-sm" href="/connexion">Se connecter</Link><Link className="btn btn-primary btn-sm hide-m" href="/inscription">Créer mon CV</Link></div>
        </Lens>
      </header>

      <main className="wrap">
        <section className="hero">
          <div className="hero-copy glass rise">
            <h1>Votre parcours,<br />en pleine lumière.</h1>
            <p>Écrivez, mesurez et adaptez votre CV à chaque offre. SmartCV AI propose, vous gardez le dernier mot.</p>
            <div className="hero-cta">
              <Link className="btn btn-primary" href="/createur">Créer mon CV <IconSpan name="arrow" /></Link>
              <Link className="btn btn-ghost" href="/tableau-de-bord">Voir le tableau de bord</Link>
            </div>
          </div>

          <div className="spatial">
            <div className="win left glass spot rise" style={delay('.2s')}><CvFit cv={demoCv} template="colonne" accent="#1f5fd6" /></div>
            <div className="rise" style={delay('.12s')}>
              <div className="win center glass">
                <div className="card-head"><h3>Analyse de votre CV</h3><span className="chip">exemple fictif</span></div>
                <div className="mini"><Ring value={72} size={160} stroke={12} label="Score ATS" /><div data-list="breakdown"><Breakdown /></div></div>
                <LineChart data={progress} height={150} />
              </div>
              <div className="grab" aria-hidden="true" />
            </div>
            <div className="side-stack">
              <div className="win glass spot rise" style={delay('.28s')}><h3 style={{ fontSize: 15, marginBottom: 6 }}>Suggestion</h3><p className="muted small" style={{ marginBottom: 12 }}>Chiffrez la refonte du parcours d’inscription pour montrer son effet.</p><Link className="btn btn-primary btn-sm" href="/createur"><IconSpan name="wand" />Essayer</Link></div>
              <div className="win glass spot rise" style={delay('.36s')}><h3 style={{ fontSize: 15, marginBottom: 12 }}>Mots-clés de l’offre</h3><div className="chips"><span className="chip good"><IconSpan name="check" />Design system</span><span className="chip good"><IconSpan name="check" />Prototypage</span><span className="chip warn"><IconSpan name="alert" />Accessibilité</span><span className="chip warn"><IconSpan name="alert" />Tests utilisateurs</span></div></div>
            </div>
            <Lens className="float-pill glass lens">
              <Link className="btn btn-ghost btn-sm" href="/createur"><IconSpan name="edit" />Rédiger</Link>
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => router.push('/analyse-ats')}><IconSpan name="scan" />Analyser</button>
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => router.push('/adaptation')}><IconSpan name="target" />Adapter</button>
              <button className="btn btn-ghost btn-sm" type="button" onClick={() => router.push('/lettres')}><IconSpan name="mail" />Accompagner</button>
            </Lens>
          </div>
        </section>

        <section className="section" id="fonctions">
          <div className="title glass"><h2>Un seul espace, de la page blanche à l’envoi</h2><p className="muted">Chaque outil reste à portée de regard.</p></div>
          <div className="bento">
            <article className="feature glass spot c8"><h3>Adaptation à l’offre</h3><p>Collez une annonce : les écarts apparaissent, avec une reformulation proposée pour chacun.</p>
              <div className="compare"><div className="inner"><span className="chip">Avant</span><p style={{ margin: '10px 0 0' }}>« Refonte du parcours d’inscription. »</p></div><div className="inner" style={{ boxShadow: 'inset 0 0 0 1.5px var(--accent)' }}><span className="chip">Proposé</span><p style={{ margin: '10px 0 0', color: 'var(--text)' }}>« Refonte du parcours d’inscription mobile, validée par des tests utilisateurs. »</p></div></div></article>
            <article className="feature glass spot c4"><h3>Candidatures</h3><p>Chaque envoi, jusqu’à la réponse.</p><div data-list="pipeline"><Pipeline /></div></article>
            <article className="feature glass spot c4"><h3>Import</h3><p>Déposez un PDF ou un document Word, vérifiez, c’est repris.</p><button className="btn btn-ghost" type="button" onClick={() => router.push('/documents#import')}><IconSpan name="upload" />Importer un CV</button></article>
            <article className="feature glass spot c4"><h3>Lettres de motivation</h3><p>Un brouillon fondé sur votre parcours, dans le ton choisi.</p><div className="chips"><span className="chip">Sobre</span><span className="chip">Chaleureux</span><span className="chip">Direct</span></div></article>
            <article className="feature glass spot c4"><h3>Versions</h3><p>Une version par offre, toutes retrouvables.</p><div className="chips"><span className="chip">Studio Lumen</span><span className="chip">Anglais</span><span className="chip">Senior</span></div></article>
          </div>
        </section>

        <section className="section" id="parcours">
          <div className="title glass"><h2>Trois étapes</h2></div>
          <div data-list="steps"><div className="steps">{steps.map(([title, text], i) => (<article key={title} className="step glass"><span className="n">Étape {i + 1}</span><h3>{title}</h3><p className="muted">{text}</p></article>))}</div></div>
        </section>

        <section className="section" id="modeles">
          <div className="title glass"><h2>Des modèles clairs et soignés</h2><p className="muted">Sobres à l’impression, lisibles par les logiciels.</p></div>
          <div className="tpl-grid">
            {TEMPLATES.map(([id, label, accent]) => (
              <article key={id} className="tpl glass spot"><CvFit cv={demoCv} template={id} accent={accent} /><footer><span>{label}</span><Link className="btn btn-ghost btn-sm" href={`/createur?modele=${id}`}>Utiliser</Link></footer></article>
            ))}
          </div>
        </section>

        <section className="section" id="tarifs">
          <div className="title glass"><h2>Commencez gratuitement</h2><p className="muted">Tarifs provisoires, à confirmer avant lancement.</p></div>
          <div data-list="plans">
            <div className="plans">
              {plans.map((p) => (
                <article key={p.name} className={`plan glass${p.featured ? ' featured' : ''}`}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}><h3>{p.name}</h3>{p.featured && <span className="chip">Recommandé</span>}</div>
                  <div className="price">{p.price} <small>{p.per}</small></div>
                  <ul>{p.items.map((item) => (<li key={item}><Icon name="check" />{item}</li>))}</ul>
                  <Link className={`btn ${p.featured ? 'btn-primary' : 'btn-ghost'}`} href="/tableau-de-bord">{p.cta}</Link>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="section">
          <div className="title glass"><h2>Questions fréquentes</h2></div>
          <div data-list="faq"><div className="faq">{faq.map(([question, answer], i) => (<details key={question} className="glass" open={i === 0}><summary>{question}</summary><p>{answer}</p></details>))}</div></div>
        </section>

        <section className="section final glass"><h2>Prêt à voir votre CV autrement ?</h2><Link className="btn btn-primary" href="/createur">Créer mon CV <IconSpan name="arrow" /></Link></section>
        <footer className="foot glass"><Brand /><span className="demo-tag">{LEGAL.map(([href, label], i) => (<span key={href}>{i > 0 && ' · '}<Link href={href}>{label}</Link></span>))}</span></footer>
      </main>
    </>
  );
}
