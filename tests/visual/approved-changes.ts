import type { Page } from '@playwright/test';

/* Changements approuvés par rapport aux maquettes (docs/DECISIONS.md). Ils sont appliqués en mémoire
   au moment de la capture : les fichiers de design-preview/ ne sont jamais modifiés. */
/* À appeler avant page.goto : les retouches s’appliquent avant le premier affichage. */
export async function approvedChanges(page: Page, mockup: string) {
  await page.addInitScript((name) => document.addEventListener('DOMContentLoaded', () => {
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
        note.textContent = 'La photo de CV arrivera avec le créateur.';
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
  }), mockup);
}
