/* Pages réservées aux comptes connectés. */
export const PRIVATE_ROUTES = [
  '/tableau-de-bord', '/createur', '/documents', '/analyse-ats', '/adaptation', '/lettres', '/candidatures', '/entretiens', '/modeles', '/profil', '/impression',
];

export const isPrivate = (pathname: string) => PRIVATE_ROUTES.some((r) => pathname === r || pathname.startsWith(`${r}/`));

/* Destination après connexion : uniquement une page connue de l'application, jamais un autre site. */
export function safeNext(value: string | null | undefined): string {
  if (!value || !value.startsWith('/') || value.startsWith('//') || value.includes('\\')) return '/tableau-de-bord';
  const url = new URL(value, 'http://local');
  return url.origin === 'http://local' && isPrivate(url.pathname) ? url.pathname + url.search + url.hash : '/tableau-de-bord';
}
