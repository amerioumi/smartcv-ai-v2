/* Exécuté une fois au démarrage du serveur : purge des données expirées, puis toutes les heures. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  /* Serverless (Vercel) : aucun processus ne reste actif, les minuteries seraient perdues. Les tâches passent par /api/cron/* (vercel.json). */
  if (process.env.VERCEL) return;
  const { purgeExpired } = await import('@/server/purge');
  const { logError } = await import('@/server/log');
  const run = () => purgeExpired().catch((error: unknown) => logError('Purge impossible', error));
  setTimeout(run, 10_000).unref();
  setInterval(run, 60 * 60_000).unref();
  /* Rappels par e-mail : un passage toutes les 10 minutes (les envois sont réservés en base, plusieurs instances ne les doublent pas). */
  if (process.env.REMINDERS_SCHEDULER === 'on') {
    const { sendDueReminders } = await import('@/server/reminders');
    setInterval(() => void sendDueReminders().catch((error: unknown) => logError('Rappels', error)), 10 * 60_000).unref();
  }
}

/* Toute erreur non rattrapée d'une page ou d'une API : journalisée sans adresse complète ni donnée saisie.
   C'est ici que se branche un service de surveillance (voir docs/PRODUCTION.md). */
export async function onRequestError(error: unknown, request: { path: string; method: string }, context: { routePath: string; routeType: string }) {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { logError } = await import('@/server/log');
  logError(`Requête ${request.method} ${context.routeType} ${context.routePath}`, error);
}
