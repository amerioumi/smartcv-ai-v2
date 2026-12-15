/* Appels aux routes d'authentification, avec des messages en français. */
export type AuthReply = { ok: true; data: Record<string, unknown> } | { ok: false; code: string; error: string };

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: 'Adresse ou mot de passe incorrect.',
  EMAIL_NOT_VERIFIED: 'Confirmez d’abord votre adresse e-mail.',
  INVALID_EMAIL: 'Saisissez une adresse e-mail valide.',
  INVALID_OTP: 'Code incorrect ou expiré.',
  OTP_EXPIRED: 'Ce code a expiré : demandez-en un nouveau.',
  TOO_MANY_ATTEMPTS: 'Trop d’essais avec ce code : demandez-en un nouveau.',
  INVALID_CODE: 'Code incorrect.',
  INVALID_BACKUP_CODE: 'Code de secours incorrect ou déjà utilisé.',
  INVALID_TWO_FACTOR_COOKIE: 'La demande a expiré : reprenez la connexion.',
  TOO_MANY_ATTEMPTS_REQUEST_NEW_CODE: 'Trop d’essais : reprenez la connexion.',
  ACCOUNT_TEMPORARILY_LOCKED: 'Trop d’essais : la vérification est bloquée quelques minutes.',
  PASSWORD_TOO_SHORT: 'Le mot de passe doit contenir au moins 8 caractères.',
  PASSWORD_TOO_LONG: 'Le mot de passe est trop long (128 caractères au maximum).',
  TERMS_REQUIRED: 'Acceptez les conditions pour continuer.',
  NAME_REQUIRED: 'Indiquez votre nom.',
  INVITE_INVALID: 'Code d’invitation incorrect. Demandez-le à la personne qui vous a invité.',
};

export async function authRequest(path: string, body: Record<string, unknown> = {}): Promise<AuthReply> {
  try {
    const response = await fetch(`/api/auth${path}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if (response.ok) return { ok: true, data };
    if (response.status === 429) return { ok: false, code: 'RATE_LIMITED', error: 'Trop d’essais. Patientez quelques minutes, puis réessayez.' };
    const code = String(data.code ?? '');
    return { ok: false, code, error: MESSAGES[code] ?? 'L’opération a échoué. Réessayez dans un instant.' };
  } catch {
    return { ok: false, code: 'OFFLINE', error: 'Connexion impossible : vérifiez votre réseau.' };
  }
}

/* L'adresse en cours de vérification reste dans l'onglet : pas dans l'URL, qui finit dans les journaux. */
const PENDING = 'smartcv-email';
export const rememberEmail = (email: string) => sessionStorage.setItem(PENDING, email);
export const pendingEmail = () => sessionStorage.getItem(PENDING) ?? '';
