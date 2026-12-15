import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import { advice } from '../../src/features/cv/advice';
import { score } from '../../src/features/cv/score';
import { demoCv, faq, steps } from '../../src/features/demo/data';
import { LANDING } from '../../src/features/marketing/content';
import { EXAMPLE_CVS } from '../support/cvs';

/* Changements approuvés par rapport aux maquettes (docs/DECISIONS.md). Ils sont appliqués en mémoire
   au moment de la capture : les fichiers de design-preview/ ne sont jamais modifiés. */
/* À appeler avant page.goto : les retouches s’appliquent avant le premier affichage. */
export async function approvedChanges(page: Page, mockup: string) {
  /* Les valeurs calculées viennent du même code que l'application. */
  const real = { tips: advice(demoCv), parts: score(demoCv).parts, cvs: EXAMPLE_CVS.map((c) => ({ name: c.name, meta: c.meta })) };
  /* Le bloc ajouté aux maquettes reprend les règles de l'application, lues à la source. */
  const appCss = readFileSync('src/styles/app.css', 'utf8').split(/\r?\n/).filter((line) => /^\.(photo-(field|thumb|body)|doc \.wrapline)\b/.test(line)).join('\n');
  await page.addInitScript(({ name, tips, parts, cvs, appCss, landing, steps, faq }) => document.addEventListener('DOMContentLoaded', () => {
    /* Phase 2 : les valeurs fictives préremplies disparaissent, les comptes sont réels. */
    const field = (selector: string, placeholder: string) => {
      const input = document.querySelector<HTMLInputElement>(selector);
      if (input) { input.removeAttribute('value'); input.value = ''; input.placeholder = placeholder; }
    };
    if (name === 'connexion') {
      field('input[type=email]', 'vous@example.com');
      field('input[type=password]', 'Votre mot de passe');
    }
    if (name === 'mot-de-passe') field('input[type=email]', '');
    if (name === 'profil') {
      /* La photo s'ajoute dans le créateur, pas sur le profil ; l'en-tête montre l'adresse du compte. */
      const photo = document.querySelector('.avatar + div');
      if (photo) {
        const note = document.createElement('p');
        note.className = 'small muted';
        note.textContent = 'La photo est facultative : ajoutez-la CV par CV, dans le créateur.';
        photo.replaceWith(note);
      }
      document.querySelector('.hello .muted')!.textContent = 'camille.durand@example.com';
    }
    const one = (selector: string) => document.querySelector<HTMLElement>(selector);
    if (name === 'connexion') {
      document.querySelectorAll('[data-msg]').forEach((button) => button.remove());
      one('.sep')?.remove();
    }
    if (name === 'entretiens') {
      one('[data-mic]')?.remove();
      one('[data-wave]')?.remove();
    }
    if (name === 'index') {
      one('#modeles h2')!.textContent = 'Des modèles clairs et soignés';
      one('.foot .demo-tag')!.textContent = 'Mentions légales · Conditions d’utilisation · Confidentialité · Cookies';
      /* La page n'annonce que ce qui fonctionne ; le reste porte « Bientôt ». */
      one('.hero-copy p')!.textContent = landing.hero;
      one('#modeles .title p')!.textContent = landing.modelsNote;
      one('#tarifs .title p')!.textContent = landing.plansNote;
      const features = [...document.querySelectorAll<HTMLElement>('#fonctions .feature')];
      const soon = '<span class="chip self-start">' + landing.soon + '</span>';
      [landing.adapt, landing.applications, landing.importCv, landing.letters].forEach((value, i) => {
        const paragraph = features[i]!.querySelector('p')!;
        paragraph.textContent = value;
        /* Phase 4 : l’import fonctionne, il ne porte plus « Bientôt ». */
        if (i !== 2) paragraph.insertAdjacentHTML('afterend', soon);
      });
      features[4]!.querySelector('p')!.textContent = landing.versionsText;
      features[4]!.querySelectorAll('.chip').forEach((chip, i) => { chip.textContent = landing.versionsChips[i]!; });
      document.querySelectorAll<HTMLElement>('.plan').forEach((plan, i) => { plan.querySelector('.btn')!.textContent = i ? landing.soon : landing.freeCta; });
      document.querySelectorAll<HTMLElement>('.faq details p').forEach((p, i) => { p.textContent = faq[i]![1]; });
      document.querySelectorAll<HTMLElement>('.step').forEach((step, i) => {
        step.querySelector('h3')!.textContent = steps[i]![0];
        step.querySelector('p')!.textContent = steps[i]![1];
      });
    }
    if (name === 'inscription') {
      document.querySelectorAll<HTMLElement>('.auth-side .list .grow').forEach((row, i) => {
        row.querySelector('b')!.textContent = steps[i]![0];
        row.querySelector('span')!.textContent = steps[i]![1];
      });
    }

    /* Phase 3 : CV réels. Ce qui reste fictif est annoncé comme exemple. */
    const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
    const text = (selector: string, value: string) => { one(selector)!.textContent = value; };
    if (name === 'createur') {
      /* Phase 3 bis : bloc photo à la fin de la section Identité. */
      document.head.insertAdjacentHTML('beforeend', '<style>' + appCss + '</style>');
      one('.editor .acc-body')!.insertAdjacentHTML('beforeend', '<div class="photo-field"><div class="photo-thumb">' + one('.editor summary svg')!.outerHTML + '</div><div class="photo-body"><b>Photo <span class="muted small">facultative</span></b><span class="muted small">JPEG, PNG ou WebP, 8 Mo au maximum. Pour un logiciel de recrutement (ATS), mieux vaut un CV sans photo.</span><div class="wrapline"><button class="btn btn-ghost btn-sm" type="button">Ajouter une photo</button></div></div></div>');
      /* Consolidation de la phase 4 : trois rubriques de plus, fermées. */
      const icon = (window as unknown as { UI: { icon: (name: string, cls?: string) => string } }).UI.icon;
      one('.editor')!.insertAdjacentHTML('beforeend', [['target', 'Langues'], ['check', 'Certifications'], ['plus', 'Autres rubriques']].map(([glyph, label]) => '<details class="acc"><summary>' + icon(glyph!) + label + icon('chev', 'chev') + '</summary></details>').join(''));
      text('.hello .muted', 'Enregistré');
      one('[data-export]')!.insertAdjacentHTML('beforebegin', '<button class="btn btn-ghost btn-sm">Versions</button>');
      text('[data-ats-ring] .ring-label span', 'Complétude');
      text('.score-line b.t', 'Complétude du CV');
      text('.score-line .muted', 'D’après les champs remplis. Ce n’est pas un score ATS.');
      all('[data-ats-bars] .hbar').forEach((row, i) => { row.querySelector('span')!.textContent = parts[i]![0]; });
      const list = one('[data-suggestions]')!;
      const head = list.closest('section')!;
      head.querySelector('h3')!.textContent = 'Conseils';
      head.querySelector('.card-head span')!.textContent = 'par règles';
      /* Phase 5 : la carte de l'assistant, au-dessus des conseils. */
      const wand = (window as unknown as { UI: { icon: (name: string) => string } }).UI.icon('wand');
      head.insertAdjacentHTML('beforebegin', '<section class="glass rise" style="--d:.18s"><div class="card-head"><h3>Assistant</h3><span class="muted small">simulation</span></div><div class="stack-v" style="gap:8px">' + ['Améliorer les descriptions', 'Corriger l’orthographe', 'Proposer un résumé'].map((label) => '<button class="btn btn-ghost btn-sm" type="button"><span data-icon="wand">' + wand + '</span>' + label + '</button>').join('') + '</div><p class="error"></p></section>');
      list.innerHTML = tips.map((t) => `<article class="inner"><h4>${t.title}</h4><p style="margin:0">${t.text}</p></article>`).join('');
    }
    if (name === 'documents') {
      /* Consolidation de la phase 4 : les boutons passent sur deux lignes. */
      document.head.insertAdjacentHTML('beforeend', '<style>' + appCss + '</style>');
      one('header .muted')!.textContent = 'Enregistrés dans votre compte';
      /* Phase 4 : la zone de dépôt de la maquette fonctionne ; seule sa note change. */
      text('[data-import] p', 'Le fichier n’est pas conservé. Vous vérifiez les champs avant que quoi que ce soit soit enregistré.');
      one('[data-demo]')!.remove();
      const cards = all('article.doc');
      cards.find((card) => card.querySelector('.letter'))!.remove();
      cards.filter((card) => card.isConnected).forEach((card, i) => {
        card.querySelector('.small.muted')!.textContent = cvs[i]!.meta;
        card.querySelector('.chip')!.textContent = 'CV';
        card.querySelector('[data-dup]')!.insertAdjacentHTML('beforebegin', '<button class="btn btn-ghost btn-sm">Renommer</button>');
      });
    }
    if (name === 'dashboard') {
      text('.hello .muted', `${cvs.length} CV enregistrés dans votre compte.`);
      /* Phase 4 : notes réelles. Le compte d’exemple n’a pas encore d’analyse, il voit les états vides ;
         l’écran rempli est vérifié par les tests de parcours. */
      const ui = (window as unknown as { UI: { ring: (el: Element) => void; icon: (name: string) => string } }).UI;
      const empty = (message: string) => '<p class="muted small">' + message + '</p>';
      one('.a-score .chip')!.remove();
      const ring = document.createElement('div');
      Object.assign(ring.dataset, { ring: '0', label: 'sur 100', size: '160', stroke: '12' });
      one('.a-score [data-ring]')!.replaceWith(ring);
      ui.ring(ring);
      text('.a-score > .muted', 'Aucune analyse pour l’instant');
      one('.a-prog .chip')!.remove();
      one('.a-prog [data-chart]')!.outerHTML = empty('La courbe apparaît à partir de deux analyses du même document.');
      one('.a-crit .card-head .muted')!.remove();
      one('.a-crit [data-list]')!.outerHTML = empty('Les critères s’affichent après une première analyse.');
      text('.a-reco h3', 'Recommandations');
      one('.a-reco .btn')!.innerHTML = '<span data-icon="scan">' + ui.icon('scan') + '</span>Analyser un CV';
      one('.a-reco [data-list]')!.innerHTML = empty('Lancez une analyse pour recevoir des recommandations.');
      /* Phase 6 : candidatures réelles. Le compte d’exemple n’en a pas : états vides. */
      one('.a-pipe .card-head .muted')!.remove();
      one('.a-pipe [data-list]')!.innerHTML = empty('Ajoutez une candidature pour suivre votre entonnoir.');
      one('.a-next .date')!.outerHTML = empty('Aucun entretien programmé.');
      one('.a-next .btn')!.textContent = 'Préparer un entretien';
      const labels = all('.kpi > span:not(.tile-ico)');
      ['candidature active', 'entretien à venir', 'CV enregistrés', 'lettre enregistrée'].forEach((label, i) => { labels[i]!.textContent = label; });
      /* Phase 5 : le nombre de lettres est réel, et le compte d’exemple n’en a pas. */
      [0, 1, 3].forEach((i) => { all('.kpi b')[i]!.textContent = '0'; });
      const rows = all('.a-docs li');
      rows[1]!.remove();
      rows.filter((row) => row.isConnected).forEach((row, i) => {
        row.querySelector('.grow b')!.textContent = cvs[i]!.name;
        row.querySelector('.grow span')!.textContent = cvs[i]!.meta;
        const chip = row.querySelector('.chip')!;
        chip.className = 'chip';
        chip.textContent = 'CV';
        const icon = row.querySelector('.tile-ico')!;
        icon.innerHTML = rows[0]!.querySelector('.tile-ico')!.innerHTML;
      });
    }
  }), { name: mockup, appCss, landing: LANDING, steps, faq, ...real });
}
