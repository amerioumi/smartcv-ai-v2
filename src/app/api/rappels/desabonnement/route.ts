/* Lien de désabonnement des e-mails de rappel : un clic suffit, sans connexion. Il est signé : il ne marche que pour
   le compte auquel il a été envoyé. Même réponse pour un lien invalide, pour ne rien révéler des comptes. */
import { unsubscribe, validUnsubscribe } from '@/server/reminders';
import { allow } from '@/server/auth/throttle';
import { logError } from '@/server/log';

const page = (message: string, status = 200) => new Response(
  `<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Rappels par e-mail</title><body style="font-family:system-ui,sans-serif;max-width:32rem;margin:15vh auto;padding:0 1rem;line-height:1.5"><h1 style="font-size:1.25rem">${message}</h1><p>Vous pouvez modifier ce choix à tout moment dans Profil → Notifications.</p></body></html>`,
  { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'content-security-policy': "default-src 'none'; style-src 'unsafe-inline'" } },
);

async function handle(request: Request) {
  const url = new URL(request.url);
  const id = url.searchParams.get('u') ?? '', token = url.searchParams.get('t') ?? '';
  const ip = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'inconnue';
  if (!(await allow('unsubscribe', ip, 30, 60_000))) return page('Trop de demandes. Réessayez dans une minute.', 429);
  if (!id || id.length > 100 || !token || !validUnsubscribe(id, token)) return page('Ce lien n’est pas valide.', 400);
  try {
    await unsubscribe(id);
  } catch (error) {
    logError('Désabonnement', error);
    return page('Le désabonnement a échoué. Réessayez dans un instant.', 500);
  }
  return page('Vous ne recevrez plus de rappels par e-mail.');
}

export const GET = handle;
/* Désabonnement en un clic demandé par la messagerie (RFC 8058). */
export const POST = handle;
