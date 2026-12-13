/* « Modifié il y a 2 h » : selon l'ancienneté seulement, pas selon le jour du calendrier. */
export function ago(date: Date | string, now = Date.now()): string {
  const then = new Date(date);
  const minutes = Math.floor((now - then.getTime()) / 60_000);
  if (minutes < 1) return 'à l’instant';
  if (minutes < 60) return `il y a ${minutes} min`;
  if (minutes < 24 * 60) return `il y a ${Math.floor(minutes / 60)} h`;
  if (minutes < 48 * 60) return 'hier';
  if (minutes < 7 * 24 * 60) return `il y a ${Math.floor(minutes / (24 * 60))} jours`;
  const sameYear = then.getFullYear() === new Date(now).getFullYear();
  return `le ${then.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...(sameYear ? {} : { year: 'numeric' }), timeZone: 'Europe/Paris' })}`;
}
