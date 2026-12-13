import type { Page } from '@playwright/test';
import { advice } from '../../src/features/cv/advice';
import { score } from '../../src/features/cv/score';
import { demoCv } from '../../src/features/demo/data';
import { EXAMPLE_CVS } from '../support/cvs';

/* Changements approuvés par rapport aux maquettes (docs/DECISIONS.md). Ils sont appliqués en mémoire
   au moment de la capture : les fichiers de design-preview/ ne sont jamais modifiés. */
/* À appeler avant page.goto : les retouches s’appliquent avant le premier affichage. */
export async function approvedChanges(page: Page, mockup: string) {
  /* Les valeurs calculées viennent du même code que l'application. */
  const real = { tips: advice(demoCv), parts: score(demoCv).parts, cvs: EXAMPLE_CVS.map((c) => ({ name: c.name, meta: c.meta })) };
  await page.addInitScript(({ name, tips, parts, cvs }) => document.addEventListener('DOMContentLoaded', () => {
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
      /* Pas d'import de photo tant qu'il n'existe pas ; l'en-tête montre l'adresse du compte. */
      const photo = document.querySelector('.avatar + div');
      if (photo) {
        const note = document.createElement('p');
        note.className = 'small muted';
        note.textContent = 'Les modèles de CV actuels ne comportent pas de photo.';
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
    }

    /* Phase 3 : CV réels. Ce qui reste fictif est annoncé comme exemple. */
    const all = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)];
    const text = (selector: string, value: string) => { one(selector)!.textContent = value; };
    if (name === 'createur') {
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
  }), { name: mockup, ...real });
}
