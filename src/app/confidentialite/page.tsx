import type { Metadata } from 'next';
import { LegalScreen, Todo } from '@/features/legal/LegalScreen';

export const metadata: Metadata = { title: 'Confidentialité' };

export default function Page() {
  return (
    <LegalScreen title="Politique de confidentialité">
      <h2>Responsable du traitement</h2>
      <p><Todo>identité et contact, délégué à la protection des données le cas échéant</Todo></p>
      <h2>Données traitées</h2>
      <ul>
        <li>Compte : nom, adresse e-mail, mot de passe conservé uniquement sous forme d’empreinte.</li>
        <li>Profil et préférences : ce que vous saisissez (téléphone, poste visé, ville) et vos réglages.</li>
        <li>Sécurité : adresse IP et navigateur de chaque session, journal des événements du compte, secret de double authentification chiffré.</li>
        <li>Documents : CV, lettres, annonces collées, candidatures suivies.</li>
        <li>Photo, si vous en ajoutez une à un CV : l’image redressée et le cadrage choisi, sans les métadonnées du fichier (position, appareil). Elle est facultative et supprimable à tout moment.</li>
        <li>Import d’un CV : le fichier est lu puis oublié. Seuls les champs que vous validez sont enregistrés ; la photo du fichier ne l’est que si vous la cochez. La reconnaissance des documents numérisés se fait sur nos serveurs, sans service extérieur.</li>
        <li>Analyses ATS : le texte lu dans le CV, l’annonce collée et les notes obtenues, 50 analyses au plus. Vous pouvez supprimer chacune ; celles d’un CV ou d’un compte effacé le sont avec lui.</li>
        <li>Technique : journaux nécessaires à la sécurité du service.</li>
      </ul>
      <h2>Finalités et bases légales</h2>
      <p>Fournir le service (exécution du contrat), le sécuriser (intérêt légitime), recourir à un prestataire d’intelligence artificielle (votre accord, demandé avant le premier envoi).</p>
      <h2>Destinataires</h2>
      <p><Todo>hébergeur, prestataire d’envoi d’e-mails, fournisseur d’IA, pays de traitement et garanties</Todo></p>
      <h2>Durées de conservation</h2>
      <p><Todo>durée par catégorie de données</Todo></p>
      <h2>Vos droits</h2>
      <p>Accès, rectification, effacement, limitation, opposition et portabilité, depuis votre profil ou par message à <Todo>adresse de contact</Todo>. Vous pouvez saisir l’autorité de contrôle (en France, la CNIL).</p>
    </LegalScreen>
  );
}
