/* Rechargement complet voulu : la session vient de changer, rien de l'état précédent ne doit rester. */
export function reloadTo(url: string): void {
  window.location.assign(url);
}
