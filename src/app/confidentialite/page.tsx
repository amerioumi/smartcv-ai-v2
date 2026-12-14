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
        <li>Entretiens d’entraînement : questions, réponses, retours et bilans, 30 au plus, supprimables un à un. Lettres : 50 au plus.</li>
        <li>Assistant IA : pour chaque demande, la fonction utilisée, le volume de texte et le coût estimé. La réponse est gardée un jour, pour ne pas refaire la même demande, puis effacée ; retirer votre accord l’efface aussitôt.</li>
        <li>Technique : journaux nécessaires à la sécurité du service.</li>
      </ul>
      <h2>Finalités et bases légales</h2>
      <p>Fournir le service (exécution du contrat), le sécuriser (intérêt légitime), recourir à un prestataire d’intelligence artificielle (votre accord, demandé avant le premier envoi).</p>
      <h2>Assistant d’intelligence artificielle</h2>
      <p>Rien n’est envoyé sans votre accord, retirable à tout moment dans votre profil. Sont transmis : le titre, le résumé, les expériences (dont le nom des employeurs), les formations sans le nom des établissements, les compétences, langues et certifications de votre CV, ainsi que l’annonce, la motivation et les réponses d’entretien que vous saisissez. Ne sont pas transmis : votre nom, votre adresse e-mail, votre téléphone, votre ville, votre photo et le destinataire d’une lettre. Les adresses, numéros et votre nom repérés dans ces textes sont masqués ; ce repérage automatique n’est pas infaillible.</p>
      <p>Le prestataire prévu est Anthropic (Claude). D’après sa documentation consultée le 14 décembre 2026, les données de son interface de programmation sont effacées sous 30 jours (plus longtemps si une demande enfreint ses règles d’usage), ne servent pas à entraîner ses modèles par défaut, et peuvent être traitées hors de l’Union européenne. Tant que l’assistant est en simulation, rien ne quitte l’application.</p>
      <h2>Destinataires</h2>
      <p><Todo>hébergeur, prestataire d’envoi d’e-mails, fournisseur d’IA, pays de traitement et garanties</Todo></p>
      <h2>Durées de conservation</h2>
      <p><Todo>durée par catégorie de données</Todo></p>
      <h2>Vos droits</h2>
      <p>Accès, rectification, effacement, limitation, opposition et portabilité, depuis votre profil ou par message à <Todo>adresse de contact</Todo>. Vous pouvez saisir l’autorité de contrôle (en France, la CNIL).</p>
    </LegalScreen>
  );
}
