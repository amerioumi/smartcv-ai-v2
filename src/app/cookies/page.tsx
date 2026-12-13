import type { Metadata } from 'next';
import { LegalScreen } from '@/features/legal/LegalScreen';

export const metadata: Metadata = { title: 'Cookies' };

export default function Page() {
  return (
    <LegalScreen title="Cookies">
      <p>SmartCV AI n’utilise aujourd’hui que des cookies de fonctionnement, sans publicité ni mesure d’audience. Ils ne nécessitent pas de consentement.</p>
      <h2>Cookies déposés</h2>
      <ul>
        <li><b>smartcv-theme</b> : mode clair ou sombre, 1 an.</li>
        <li><b>smartcv-opaque</b> : réduction de la transparence, 1 an.</li>
        <li><b>smartcv.session_token</b> : garde votre connexion, 7 jours après la dernière activité, ou jusqu’à la fermeture du navigateur si « Rester connecté » est décoché.</li>
        <li><b>smartcv.known.…</b> : reconnaît un navigateur sur lequel vous vous êtes déjà connecté, pour que des essais faits par un inconnu sur votre adresse ne vous bloquent pas. Il n’ouvre aucune session. 1 an.</li>
        <li><b>smartcv.two_factor</b> : quelques minutes, pendant la double authentification.</li>
      </ul>
      <p>Toute mesure d’audience serait soumise à votre accord préalable.</p>
    </LegalScreen>
  );
}
