import type { Metadata } from 'next';
import { LegalScreen, Todo } from '@/features/legal/LegalScreen';

export const metadata: Metadata = { title: 'Conditions d’utilisation' };

export default function Page() {
  return (
    <LegalScreen title="Conditions d’utilisation">
      <h2>Objet</h2>
      <p>SmartCV AI aide à rédiger, mettre en forme et adapter des CV et des lettres de motivation.</p>
      <h2>Compte</h2>
      <p>Vous êtes responsable de l’exactitude des informations saisies et de la confidentialité de votre mot de passe.</p>
      <h2>Suggestions automatiques</h2>
      <p>Les scores et les propositions sont des aides à la rédaction. Ils ne garantissent ni un entretien ni une embauche. Vous validez chaque modification et ne devez pas déclarer de compétences que vous ne possédez pas.</p>
      <h2>Offres et paiement</h2>
      <p><Todo>prix, durée, résiliation, remboursement, droit de rétractation</Todo></p>
      <h2>Responsabilité et droit applicable</h2>
      <p><Todo>limites de responsabilité, droit applicable, médiation</Todo></p>
    </LegalScreen>
  );
}
