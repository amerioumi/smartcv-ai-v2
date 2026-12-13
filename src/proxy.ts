import { NextResponse, type NextRequest } from 'next/server';

/* Politique de sécurité de contenu avec un jeton par requête, et pages de maintenance. */
export function proxy(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString('base64');
  const dev = process.env.NODE_ENV === 'development';
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    /* Les maquettes positionnent des éléments avec des attributs style. */
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self'",
    `connect-src 'self'${dev ? ' ws:' : ''}`,
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  requestHeaders.set('content-security-policy', csp);
  /* Seules ces deux valeurs sont acceptées : un en-tête envoyé par le visiteur est ignoré. */
  const theme = request.nextUrl.searchParams.get('theme');
  if (theme === 'light' || theme === 'dark') requestHeaders.set('x-theme', theme);
  else requestHeaders.delete('x-theme');

  const maintenance = process.env.MAINTENANCE === '1' && request.nextUrl.pathname !== '/maintenance';
  const response = maintenance
    ? NextResponse.rewrite(new URL('/maintenance', request.url), { status: 503, request: { headers: requestHeaders } })
    : NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set('content-security-policy', csp);
  return response;
}

export const config = { matcher: ['/((?!_next/static|_next/image|img/|fonts/|favicon.ico|icon.svg).*)'] };
