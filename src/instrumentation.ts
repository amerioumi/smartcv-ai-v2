/* Exécuté une fois au démarrage du serveur : purge des données expirées, puis toutes les heures. */
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { purgeExpired } = await import('@/server/purge');
  const run = () => purgeExpired().catch((error: unknown) => console.error('Purge impossible :', error instanceof Error ? error.message : error));
  setTimeout(run, 10_000).unref();
  setInterval(run, 60 * 60_000).unref();
}
