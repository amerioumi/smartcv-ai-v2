/* Rechargement complet voulu : la session vient de changer, rien de l'état précédent ne doit rester. */
export function reloadTo(url: string): void {
  // eslint-disable-next-line @next/next/no-location-assign-relative-destination
  window.location.assign(url);
}
