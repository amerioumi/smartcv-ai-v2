import 'server-only';
import { createHash, createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

/* « Appareil connu » : après une preuve réussie (mot de passe, code reçu par e-mail), le navigateur reçoit
   un cookie signé, propre à l'adresse. Ses essais sont alors comptés à part : un inconnu qui multiplie les
   tentatives sur votre adresse bloque les autres inconnus, pas vous. Le cookie n'ouvre aucune session. */
export const KNOWN_DEVICE_MAX_AGE = 60 * 60 * 24 * 365;

export const deviceCookieName = (email: string) =>
  `smartcv.known.${createHash('sha256').update(email).digest('hex').slice(0, 16)}`;

const signature = (secret: string, email: string, id: string) =>
  createHmac('sha256', secret).update(`known-device:${email}:${id}`).digest('base64url');

export function issueDevice(secret: string, email: string): string {
  const id = randomUUID();
  return `${id}.${signature(secret, email, id)}`;
}

/* L'identifiant de l'appareil si le cookie est authentique pour cette adresse, sinon rien. */
export function readDevice(secret: string, email: string, value: string | null | undefined): string | undefined {
  const [id, given] = (value ?? '').split('.');
  if (!id || !given) return undefined;
  const expected = Buffer.from(signature(secret, email, id));
  const actual = Buffer.from(given);
  return actual.length === expected.length && timingSafeEqual(actual, expected) ? id : undefined;
}
