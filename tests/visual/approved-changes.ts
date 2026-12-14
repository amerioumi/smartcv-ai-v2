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
  const photoCss = readFileSync('src/styles/app.css', 'utf8').split(/\r?\n/).filter((line) => /^\.photo-(field|thumb|body)\b/.test(line)).join('\n');
  await page.addInitScript(({ name, tips, parts, cvs, photoCss, landing, steps, faq }) => document.addEventListener('DOMContentLoaded', () => {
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
        paragraph.insertAdjacentHTML('afterend', soon);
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
      document.head.insertAdjacentHTML('beforeend', '<style>' + photoCss + '</style>');
      one('.editor .acc-body')!.insertAdjacentHTML('beforeend', '<div class="photo-field"><div class="photo-thumb">' + one('.editor summary svg')!.outerHTML + '</div><div class="photo-body"><b>Photo <span class="muted small">facultative</span></b><span class="muted small">JPEG, PNG ou WebP, 8 Mo au maximum. Pour un logiciel de recrutement (ATS), mieux vaut un CV sans photo.</span><div class="wrapline"><button class="btn btn-ghost btn-sm" type="button">Ajouter une photo</button></div></div></div>');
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
      list.innerHTML = tips.map((t) => `<article class="inner"><h4>${t.title}</h4><p style="margin:0">${t.text}</p></article>`).join('');
    }
    if (name === 'documents') {
      one('header .muted')!.textContent = 'Enregistrés dans votre compte';
      text('#import .chip', 'Bientôt');
      const upload = one('[data-import] svg')!.outerHTML;
      one('[data-import]')!.outerHTML = '<div class="drop" style="width:100%">' + upload + '<b>Import PDF et Word</b><span class="small muted">Cette fonction n’est pas encore disponible.</span></div><p class="small muted mt">En attendant, créez votre CV dans l’éditeur : vos coordonnées sont reprises de votre profil.</p><a class="btn btn-ghost btn-sm mt" href="createur.html">Créer un CV</a>';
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
      text('.a-score > .muted', 'Exemple : l’analyse ATS n’est pas encore disponible');
      text('.a-prog .chip', 'Exemple');
      text('.a-crit .card-head .muted', 'exemple');
      text('.a-reco h3', 'Recommandations (exemple)');
      text('.a-pipe .card-head .muted', 'exemple');
      const labels = all('.kpi > span:not(.tile-ico)');
      ['candidatures (exemple)', 'entretiens (exemple)', 'CV enregistrés', 'lettre (exemple)'].forEach((label, i) => { labels[i]!.textContent = label; });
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
  }), { name: mockup, photoCss, landing: LANDING, steps, faq, ...real });
}
