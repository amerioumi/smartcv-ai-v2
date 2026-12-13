/* Conseils calculés par des règles simples : ils signalent, ils n'écrivent rien à la place de la personne.
   Les propositions rédigées par l'IA arriveront en phase 5. */
import { lines, skillList, type Cv } from './model';

export type Advice = { id: string; title: string; text: string };

export function advice(cv: Cv): Advice[] {
  const out: Advice[] = [];
  const missing = [[cv.name, 'le nom'], [cv.title, 'le poste visé'], [cv.email, 'l’adresse e-mail'], [cv.phone, 'le téléphone'], [cv.city, 'la ville']]
    .filter(([value]) => !value!.trim()).map(([, label]) => label);
  if (missing.length) out.push({ id: 'identite', title: 'Compléter votre identité', text: `Il manque : ${missing.join(', ')}.` });
  if (cv.summary.trim().length < 200) out.push({ id: 'profil', title: 'Étoffer votre profil', text: 'Deux ou trois phrases sur votre parcours et le poste que vous visez.' });
  const filled = cv.experiences.filter((x) => x.role.trim() || x.company.trim());
  if (!filled.length) out.push({ id: 'experiences', title: 'Ajouter une expérience', text: 'Un stage, un projet ou une activité associative compte aussi.' });
  else if (!lines(filled[0]!.bullets).some((l) => /\d/.test(l)))
    out.push({ id: 'chiffres', title: 'Chiffrer un résultat', text: 'Votre expérience la plus récente ne contient aucune mesure. N’ajoutez qu’un chiffre que vous pouvez justifier.' });
  if (skillList(cv.skills).length < 6) out.push({ id: 'competences', title: 'Compléter les compétences', text: 'Citez les outils et savoir-faire que vous pratiquez réellement.' });
  return out;
}
