import type { Page } from '@playwright/test';

/* Changements approuvés par rapport aux maquettes (docs/DECISIONS.md). Ils sont appliqués en mémoire
   au moment de la capture : les fichiers de design-preview/ ne sont jamais modifiés. */
/* À appeler avant page.goto : les retouches s’appliquent avant le premier affichage. */
export async function approvedChanges(page: Page, mockup: string) {
  await page.addInitScript((name) => document.addEventListener('DOMContentLoaded', () => {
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
