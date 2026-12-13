import { getAuth } from '@/server/auth/auth';

/* Liste blanche : seules les opérations utilisées par les écrans sont joignables depuis le navigateur.
   Tout le reste passe par des actions serveur, qui redemandent le mot de passe quand il le faut. */
const PUBLIC = new Set([
  '/sign-up/email', '/sign-in/email', '/sign-out',
  '/email-otp/send-verification-otp', '/email-otp/check-verification-otp', '/email-otp/verify-email',
  '/email-otp/request-password-reset', '/email-otp/reset-password',
  '/two-factor/verify-totp', '/two-factor/verify-backup-code',
]);

export async function POST(request: Request) {
  const path = new URL(request.url).pathname.replace(/^\/api\/auth/, '');
  if (!PUBLIC.has(path)) return new Response('Not Found', { status: 404 });
  return withoutSessionToken(await getAuth().handler(request));
}

/* La bibliothèque recopie le jeton de session dans ses réponses. Le navigateur le reçoit déjà dans un cookie
   que les scripts ne peuvent pas lire : la copie ne sert à aucun écran et l'exposerait à un script injecté. */
async function withoutSessionToken(response: Response): Promise<Response> {
  if (!response.headers.get('content-type')?.includes('application/json')) return response;
  const body: unknown = await response.clone().json().catch(() => null);
  if (!body || typeof body !== 'object') return response;
  const headers = new Headers(response.headers);
  headers.delete('content-length');
  return new Response(JSON.stringify(body, (key, value) => (key === 'token' ? undefined : value)), { status: response.status, headers });
}
