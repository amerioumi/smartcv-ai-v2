/* Moteur d'analyse, par règles. Deux notes distinctes :
   - la compatibilité technique : un logiciel de tri peut-il lire et ranger ce fichier ?
   - la qualité du contenu : ce qui est écrit est-il complet et précis ?
   L'adéquation à une offre est une troisième mesure (keywords.ts). Chaque règle a un poids, rend
   « acquis » (tous les points), « à surveiller » (la moitié) ou « à corriger » (aucun), et dit ce qu'elle
   a observé. Ce ne sont que des estimations : aucun logiciel de recrutement n'est simulé. */
import { extraList, lines, skillList, type Cv, type Model } from '@/features/cv/model';
import { fold, periodOf, type SectionId } from '@/features/import/parse';
import { plainText, type Extraction } from '@/features/import/types';

export type Status = 'ok' | 'warn' | 'fail';
export type Group = 'lecture' | 'structure' | 'coordonnees' | 'forme' | 'contenu';
export type Rule = { id: string; group: Group; weight: number; status: Status; title: string; detail: string; advice?: string };

export const GROUPS: Record<Group, { label: string; text: string }> = {
  lecture: { label: 'Lecture', text: 'Le texte est-il extrait en entier et sans caractères abîmés ?' },
  structure: { label: 'Structure', text: 'Les rubriques, le poste et les dates sont-ils reconnus ?' },
  coordonnees: { label: 'Coordonnées', text: 'Peut-on vous joindre à partir du texte lu ?' },
  forme: { label: 'Mise en forme', text: 'Colonnes, tableaux, images et longueur.' },
  contenu: { label: 'Contenu', text: 'Profil, réalisations et compétences.' },
};

export type Subject = {
  file: Extraction;
  cv: Cv;
  headings: SectionId[];
  /* Pour un CV créé ici : on vérifie aussi que tout ce qui a été saisi se retrouve dans le PDF. */
  own?: { model: Model; photo: boolean };
};

export type Scores = { technical: number; content: number; groups: [group: Group, value: number][] };

const squash = (text: string) => fold(text).replace(/\s+/g, '');
const plural = (n: number, word: string) => `${n} ${word}${n > 1 ? 's' : ''}`;

/* Année seule, « mois année » ou « 03/2020 » : mélanger les écritures gêne le tri par ancienneté. */
const dateStyle = (period: string) => (/\d{1,2}\s*[/.]\s*(19|20)\d\d/.test(period) ? 'chiffres' : /\p{L}{3,}\.?\s+(19|20)\d\d/u.test(period) ? 'mois' : 'année');

export function rules({ file, cv, headings, own }: Subject): Rule[] {
  const out: Rule[] = [];
  const add = (group: Group, id: string, weight: number, status: Status, title: string, detail: string, advice?: string) =>
    out.push({ id, group, weight, status, title, detail, ...(status === 'ok' || !advice ? {} : { advice }) });

  const text = plainText(file);
  const chars = text.replace(/\s/g, '').length;
  const jobs = cv.experiences.filter((x) => x.role.trim() || x.company.trim() || x.bullets.trim());

  /* ---- Lecture ---- */
  /* Un texte retrouvé par reconnaissance optique n'est pas lisible par un logiciel de tri. */
  const readable = !file.ocr && (chars >= 200 * Math.max(1, file.pages ?? 1) || (Boolean(own) && chars > 0));
  add('lecture', 'texte', 20, readable ? 'ok' : chars > 60 && !file.ocr ? 'warn' : 'fail', 'Texte sélectionnable',
    file.ocr ? 'Document numérisé : il ne contient pas de texte, seulement des images.' : readable ? `${chars} caractères lus.` : `Seulement ${chars} caractères lus.`,
    'Le document est peut-être une image (scan). Exportez-le depuis un traitement de texte, ou recréez-le ici.');
  if (own) {
    const found = squash(text);
    const entered = [cv.name, cv.title, cv.email, cv.phone, cv.city, ...cv.summary.split('\n'), ...jobs.flatMap((x) => [x.role, x.company, x.period, ...lines(x.bullets)]), ...cv.education.flatMap((x) => [x.degree, x.school, x.period]), ...skillList(cv.skills), ...lines(cv.languages ?? ''), ...lines(cv.certifications ?? ''), ...extraList(cv).flatMap((e) => lines(e.text))].map(squash).filter(Boolean);
    const missing = entered.filter((v) => !found.includes(v)).length;
    add('lecture', 'complet', 10, missing === 0 ? 'ok' : missing <= entered.length * 0.1 ? 'warn' : 'fail', 'Tout le contenu est lu',
      missing ? `${plural(missing, 'élément')} saisi${missing > 1 ? 's' : ''} ne se retrouve${missing > 1 ? 'nt' : ''} pas à l’identique dans le texte lu.` : 'Tout ce que vous avez saisi se retrouve dans le fichier.',
      'Comparez avec « Ce que lit le logiciel » : un mot coupé ou un symbole rare peut en être la cause.');
  }
  const broken = (text.match(/[\ufffd\ue000-\uf8ff]/g) ?? []).length;
  const spaced = /(?:^|\s)(?:\p{Lu} ){4,}\p{Lu}(?=\s|$)/mu.test(text);
  add('lecture', 'caracteres', 5, broken > 3 ? 'fail' : broken || spaced ? 'warn' : 'ok', 'Caractères lisibles',
    broken ? `${plural(broken, 'caractère')} illisible${broken > 1 ? 's' : ''}.` : spaced ? 'Des mots sont lus lettre par lettre.' : 'Aucun caractère abîmé détecté.',
    'Utilisez une police courante et évitez l’espacement large entre les lettres.');

  /* ---- Structure ---- */
  const section = (id: SectionId, label: string, weight: number) => add('structure', id, weight, headings.includes(id) ? 'ok' : weight >= 10 ? 'fail' : 'warn',
    `Rubrique « ${label} » reconnue`, headings.includes(id) ? 'Titre reconnu dans le texte.' : 'Titre non trouvé dans le texte.', `Intitulez la rubrique simplement « ${label} », si elle s’applique à votre parcours.`);
  section('experiences', 'Expériences', 10);
  section('education', 'Formation', 6);
  section('skills', 'Compétences', 6);
  add('structure', 'poste', 5, cv.title.trim() ? 'ok' : 'warn', 'Poste visé indiqué', cv.title.trim() ? `« ${cv.title.trim()} »` : 'Aucun intitulé sous le nom.', 'Indiquez sous votre nom le poste que vous visez.');
  const undated = jobs.filter((x) => !periodOf(x.period) && !/\d{4}/.test(x.period)).length;
  add('structure', 'dates', 8, !jobs.length ? 'fail' : !undated ? 'ok' : undated < jobs.length ? 'warn' : 'fail', 'Expériences datées',
    !jobs.length ? 'Aucune expérience reconnue.' : undated ? `${plural(undated, 'expérience')} sans date.` : 'Chaque expérience a une période.', 'Ajoutez une période à chaque expérience, avec l’année.');
  const styles = new Set([...jobs, ...cv.education].map((x) => x.period.trim()).filter((p) => /\d{4}/.test(p)).map(dateStyle));
  add('structure', 'format-dates', 4, styles.size <= 1 ? 'ok' : 'warn', 'Dates écrites de la même façon', styles.size <= 1 ? 'Un seul format.' : `${styles.size} formats différents.`, 'Choisissez un format (par exemple « mars 2021 – juin 2023 ») et gardez-le partout.');

  /* ---- Coordonnées ---- */
  const inMargins = (value: string) => Boolean(value) && !squash(file.lines.map((l) => l.text).join(' ')).includes(squash(value)) && squash(file.margins.join(' ')).includes(squash(value));
  add('coordonnees', 'email', 10, cv.email ? 'ok' : 'fail', 'Adresse e-mail lue', cv.email || 'Aucune adresse reconnue.', 'Écrivez l’adresse en texte, près de votre nom.');
  add('coordonnees', 'telephone', 6, cv.phone ? 'ok' : 'warn', 'Téléphone lu', cv.phone || 'Aucun numéro reconnu.', 'Ajoutez un numéro de téléphone, en texte.');
  add('coordonnees', 'ville', 3, cv.city ? 'ok' : 'warn', 'Ville indiquée', cv.city || 'Aucune ville reconnue.', 'Indiquez au moins la ville : l’adresse complète n’est pas nécessaire.');
  if (file.kind === 'docx') {
    const hidden = inMargins(cv.email) || inMargins(cv.phone);
    add('coordonnees', 'entete', 6, hidden ? 'fail' : 'ok', 'Coordonnées dans le corps du document', hidden ? 'Elles sont dans l’en-tête ou le pied de page.' : 'Elles ne dépendent pas de l’en-tête.', 'Déplacez-les dans le corps : beaucoup de logiciels ignorent les en-têtes.');
  }

  /* ---- Mise en forme ---- */
  const columns = file.columns || own?.model === 'lateral';
  add('forme', 'colonnes', 10, columns ? 'warn' : 'ok', 'Une seule colonne', columns ? 'Le document a deux colonnes : certains logiciels mélangent les lignes.' : 'Lecture de haut en bas.', 'Pour un envoi par formulaire en ligne, préférez un modèle à une colonne, comme « Colonne ».');
  if (!own) add('forme', 'tableaux', 8, file.textboxes ? 'fail' : file.tables ? 'warn' : 'ok', 'Ni tableau ni zone de texte',
    file.textboxes ? `${plural(file.textboxes, 'zone')} de texte.` : file.tables ? `${plural(file.tables, 'tableau')}${file.tables > 1 ? 'x' : ''}.`.replace('tableaus', 'tableau') : 'Aucun détecté.', 'Placez le texte directement dans la page.');
  const picture = own ? own.photo : file.images > 0;
  add('forme', 'images', 5, picture ? 'warn' : 'ok', 'Sans image ni photo', picture ? 'Le document contient une image ou une photo.' : 'Aucune image.', 'Pour un logiciel de tri, mieux vaut un CV sans photo ; aucune information ne doit être dans une image.');
  if (file.pages !== null) add('forme', 'pages', 6, file.pages <= 2 ? 'ok' : file.pages === 3 ? 'warn' : 'fail', 'Longueur raisonnable', plural(file.pages, 'page') + '.', 'Visez une à deux pages : gardez ce qui sert le poste visé.');

  /* ---- Contenu ---- */
  const bullets = jobs.flatMap((x) => lines(x.bullets));
  const summary = cv.summary.trim().length;
  add('contenu', 'profil', 15, !summary ? 'fail' : summary < 150 || summary > 700 ? 'warn' : 'ok', 'Profil de quelques phrases',
    !summary ? 'Aucun profil.' : `${summary} caractères${summary < 150 ? ' : c’est court' : summary > 700 ? ' : c’est long' : ''}.`, 'Deux à quatre phrases sur votre parcours et ce que vous visez, sans rien ajouter que vous ne puissiez défendre.');
  const bare = jobs.filter((x) => !lines(x.bullets).length).length;
  add('contenu', 'decrites', 15, !jobs.length ? 'fail' : !bare ? 'ok' : bare < jobs.length ? 'warn' : 'fail', 'Expériences décrites',
    !jobs.length ? 'Aucune expérience.' : bare ? `${plural(bare, 'expérience')} sans description.` : 'Chaque expérience est décrite.', 'Décrivez en quelques lignes ce que vous avez réellement fait.');
  /* Une année n'est pas un résultat. */
  const measured = bullets.filter((b) => /\d/.test(b.replace(/\b(19|20)\d\d\b/g, ''))).length;
  add('contenu', 'chiffres', 20, bullets.length && measured * 3 >= bullets.length ? 'ok' : measured ? 'warn' : 'fail', 'Résultats chiffrés',
    bullets.length ? `${measured} ligne${measured > 1 ? 's' : ''} sur ${bullets.length} contien${measured > 1 ? 'nent' : 't'} un chiffre.` : 'Aucune réalisation.', 'Ajoutez des chiffres (volume, délai, effectif, pourcentage) uniquement s’ils sont exacts.');
  const long = bullets.filter((b) => b.length > 220).length;
  add('contenu', 'longueur', 8, long ? 'warn' : 'ok', 'Lignes courtes', long ? `${plural(long, 'ligne')} de plus de 220 caractères.` : 'Aucune ligne trop longue.', 'Une idée par ligne.');
  const personal = bullets.filter((b) => /(^|\s)(je|j’|j'|mon|ma|mes)(\s|$|(?<=[’']))/i.test(b)).length;
  add('contenu', 'style', 5, personal ? 'warn' : 'ok', 'Style direct', personal ? `${plural(personal, 'ligne')} à la première personne.` : 'Pas de « je » dans les réalisations.', 'Commencez par l’action : « Organisé… », « Mise en place de… ».');
  add('contenu', 'repetitions', 5, new Set(bullets.map(fold)).size < bullets.length ? 'warn' : 'ok', 'Pas de répétition', new Set(bullets.map(fold)).size < bullets.length ? 'Une ligne est répétée.' : 'Aucune ligne en double.', 'Supprimez les lignes identiques.');
  const count = skillList(cv.skills).length;
  add('contenu', 'competences', 12, !count ? 'fail' : count < 5 || count > 25 ? 'warn' : 'ok', 'Compétences listées', count ? `${plural(count, 'compétence')}.` : 'Aucune compétence.', 'Citez de 5 à 25 savoir-faire et outils que vous pratiquez réellement.');
  add('contenu', 'formation', 10, cv.education.some((x) => x.degree.trim() || x.school.trim()) ? 'ok' : 'warn', 'Formation renseignée', cv.education.some((x) => x.degree.trim() || x.school.trim()) ? 'Au moins un diplôme ou une formation.' : 'Aucune formation.', 'Indiquez votre dernier diplôme ou formation, s’il y en a un.');

  return out;
}

export const POINTS: Record<Status, number> = { ok: 1, warn: 0.5, fail: 0 };

const mark = (list: Rule[]) => {
  const total = list.reduce((sum, r) => sum + r.weight, 0);
  return total ? Math.round((100 * list.reduce((sum, r) => sum + r.weight * POINTS[r.status], 0)) / total) : 0;
};

export function scores(list: Rule[]): Scores {
  const technical = list.filter((r) => r.group !== 'contenu');
  /* Un fichier dont on ne lit rien ne peut pas être « compatible », quoi que disent les autres règles. */
  const unreadable = technical.some((r) => r.id === 'texte' && r.status === 'fail');
  return {
    technical: unreadable ? Math.min(20, mark(technical)) : mark(technical),
    content: mark(list.filter((r) => r.group === 'contenu')),
    groups: (['lecture', 'structure', 'coordonnees', 'forme'] as const).map((g) => [g, mark(list.filter((r) => r.group === g))]),
  };
}

export const verdict = (value: number) => (value >= 85 ? 'Très lisible' : value >= 70 ? 'Solide' : value >= 50 ? 'À renforcer' : 'À revoir');
