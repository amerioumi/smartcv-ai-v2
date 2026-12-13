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
  return getAuth().handler(request);
}
