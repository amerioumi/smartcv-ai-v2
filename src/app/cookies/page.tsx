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
      </ul>
      <p>La connexion au compte ajoutera un cookie de session. Toute mesure d’audience serait soumise à votre accord préalable.</p>
    </LegalScreen>
  );
}
