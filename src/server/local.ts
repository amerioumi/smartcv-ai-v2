import 'server-only';
import { getEnv, isLocalUrl } from './env';

/* Les outils de développement (boîte e-mail, revue des écrans) n'existent que sur la machine locale. */
export const isLocalDevelopment = () => getEnv().EMAIL_TRANSPORT === 'outbox' && isLocalUrl(getEnv().APP_URL);
