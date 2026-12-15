/* Déclenche l'envoi des rappels depuis un planificateur externe (Vercel Cron, cron système). Désactivé sans CRON_SECRET.
   Planification quotidienne (plan gratuit de Vercel) : « relance du jour » et « entretien demain / aujourd'hui » ; le rappel « une heure avant » exige un passage fréquent. */
import { cronDenied } from '@/server/cron';
import { sendDueReminders } from '@/server/reminders';

export const maxDuration = 60;

async function handle(request: Request) {
  const denied = cronDenied(request);
  if (denied) return denied;
  const daily = new URL(request.url).searchParams.get('mode') === 'quotidien';
  return Response.json(await sendDueReminders(new Date(), { daily }));
}

export const GET = handle;
export const POST = handle;
