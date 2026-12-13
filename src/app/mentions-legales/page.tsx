import type { Metadata } from 'next';
import { LegalScreen, Todo } from '@/features/legal/LegalScreen';

export const metadata: Metadata = { title: 'Mentions légales' };

export default function Page() {
  return (
    <LegalScreen title="Mentions légales">
      <h2>Éditeur du service</h2>
      <p><Todo>raison sociale ou nom, forme juridique, capital, adresse</Todo></p>
      <p>Immatriculation : <Todo>numéro SIREN ou équivalent</Todo>. Contact : <Todo>adresse e-mail et téléphone</Todo>.</p>
      <p>Responsable de la publication : <Todo>nom</Todo>.</p>
      <h2>Hébergement</h2>
      <p><Todo>nom, adresse et téléphone de l’hébergeur</Todo></p>
      <h2>Propriété</h2>
      <p>L’interface et les contenus du service sont protégés. Les documents que vous créez restent les vôtres.</p>
      <h2>Crédits photographiques</h2>
      <p>Photographies utilisées en décor : voir <a href="/img/CREDITS.txt">les crédits</a>.</p>
    </LegalScreen>
  );
}
