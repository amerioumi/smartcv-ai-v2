/* Inscription sur invitation : protège les crédits d'IA et l'envoi d'e-mails d'un site ouvert à Internet.
   Les codes viennent de l'environnement (INVITE_CODES), jamais du code ni de Git ; la comparaison est à temps constant. */
import 'server-only';
import { createHash, timingSafeEqual } from 'node:crypto';
import { getEnv, parseInviteCodes } from '@/server/env';

const digest = (value: string) => createHash('sha256').update(value).digest();

export const inviteRequired = () => getEnv().SIGNUP_MODE === 'invite';

/* Vrai si l'inscription est libre, ou si le code donné est l'un des codes d'invitation. Tous les codes sont comparés. */
export function inviteAccepted(given: unknown): boolean {
  const env = getEnv();
  if (env.SIGNUP_MODE !== 'invite') return true;
  if (typeof given !== 'string' || !given.trim()) return false;
  const wanted = digest(given.trim());
  let ok = false;
  for (const code of parseInviteCodes(env.INVITE_CODES)) if (timingSafeEqual(digest(code), wanted)) ok = true;
  return ok;
}
