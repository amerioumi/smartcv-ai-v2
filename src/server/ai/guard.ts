/* Contrôle « rien d'inventé, rien de gonflé » : ce que propose un modèle ne doit contenir aucun chiffre,
   outil, nom propre ni titre absent de ce que la personne a écrit, ni lui prêter un rôle plus grand.
   Ce contrôle par règles ne voit pas tout (une exagération dite en mots courants peut lui échapper) :
   chaque proposition reste soumise à la personne. */
import { contains, offerTerms } from '@/features/ats/keywords';
import { skillList } from '@/features/cv/model';
import { fold } from '@/features/import/parse';

const numbers = (text: string) => (text.match(/\d+(?:[.,]\d+)?/g) ?? []).map((n) => n.replace(',', '.'));
const tokens = (text: string) => fold(text).match(/[\p{L}\p{N}+#]+/gu) ?? [];
/* Titres, diplômes et rangs : les ajouter change ce que le CV prétend. */
const CLAIMS = /(?<![\p{L}])(master|licence|doctorat|mba|bts|dut|bac\s*\+\s*\d|diplôm\p{L}*|ingénieure?|certifi\p{L}*|bilingue|expert\p{L}*|responsable|directeur|directrice|manager|cheffe?\s+d[e’'])(?![\p{L}])/giu;
/* Un mot capitalisé en milieu de phrase désigne en général un nom propre. */
const PROPER = /(?<![.!?:•\n]\s{0,3})(?<=[\p{L}\p{N},;)’'] )\p{Lu}[\p{L}\p{N}+#.-]*/gu;

/* Les familles de mots sont reconnues à leur début, sans accents. */
type Family = [label: string, roots: RegExp];
const family = (label: string, roots: string): Family => [label, new RegExp(`(?<![\\p{L}])(?:${roots})`, 'u')];
/* Diriger les autres. */
const LEADING: Family[] = [
  family('pilotage', 'pilot'), family('direction', 'dirig|direction'), family('encadrement', 'encadr|manag|superviz|supervis|tutorat|mentor'),
  family('coordination', 'coordon|coordin|orchestr'), family('responsabilité', 'responsab|en charge de'), family('commandement', 'chef|leader|lead\\b|a la tete'),
  family('recrutement', 'recrut'), family('arbitrage', 'arbitr|gouvern'), family('stratégie', 'strateg'), family('animation', 'anim'),
];
/* Se présenter comme l'auteur. */
const OWNING: Family[] = [
  family('conception', 'concu|concev|concep|architect'), family('création', 'cree|creer|creat|fonde|fondat'), family('lancement', 'lanc'),
  family('définition', 'defini'), family('conduite', 'mene\\b|menee?s?\\b|conduit'), family('développement', 'developp'),
  family('mise en place', 'mis en place|mise en place|deploi|deploy|instaur|initie'), family('construction', 'construi|elabor|bati'),
  family('réalisation', 'realis'), family('gestion', 'gestion|gere|gerer|gerant'),
];
/* Amplifier : autonomie, niveau, ampleur. */
const BOOSTING: Family[] = [
  family('autonomie', 'seul|autonom|independam'), family('totalité', 'entier|entierement|integral|complet(?:es?|s|ement)?(?![a-z])|totalite|totalement|de bout en bout|de a a z'),
  family('niveau', 'expert|expertise|maitris|avance|approfondi|confirme|reconnu|senior|solide'), family('ampleur', 'majeur|significati|fortement|considerabl|nettement|massif|ambitieu|complexe'),
  family('envergure', 'international|transverse|transversal|strategi'),
];
/* Annoncer un résultat. */
const RESULTS: Family[] = [
  family('amélioration', 'amelior|optimis|renforc'), family('hausse', 'augment|accroi|accru|doubl|tripl|croissan|boost'),
  family('baisse', 'redui|reduc|diminu|economi'), family('succès', 'succes|reussi|performan|efficac|efficien'),
];
/* Une simple participation : elle doit rester dite comme telle. */
const HELPING = /(?<![\p{L}])(particip|contribu|aide|aider|assist|soutien|soutenu|appui|appuy|collabor|epaul|sous la (supervision|direction|responsabilite)|stagiaire)/u;

/* Développer ses propres compétences n'attribue aucune réalisation : seul ce tour est mis de côté, le reste de la phrase reste contrôlé. */
const SELF_DEVELOPMENT = /developp\p{L}*\s+(?:(?:mes|ses|ma|mon|nos|leurs)\s+)(?:competences?|connaissances?|savoir[- ]faire|experiences?|polyvalence|capacites?|aptitudes?)/gu;
/* Un métier dit la même chose que l'activité qu'il exerce : « vendeuse » porte la vente. */
const DERIVED: [RegExp, string][] = [[/(?<![\p{L}])vendeu(?:r|se)s?(?![\p{L}])/u, 'vente']];
const withDerived = (source: string) => [source, ...DERIVED.filter(([from]) => from.test(fold(source))).map(([, to]) => to)].join('\n');

const added = (families: Family[], after: string, source: string) => families.filter(([, roots]) => roots.test(after) && !roots.test(source)).map(([label]) => label);

/* Ce que `after` prête à la personne et que `source` ne disait pas. `source` est le passage réécrit et son
   poste : un rôle tenu ailleurs dans le CV ne se reporte pas sur celui-ci. `original` est le seul texte
   réécrit : c'est lui qui dit s'il s'agissait d'une simple participation (un intitulé « Assistante » non). */
export function escalations(after: string, source: string, original = source): string[] {
  const [next, known] = [fold(after), fold(source)];
  const found = added([...LEADING, ...OWNING, ...BOOSTING, ...RESULTS], next.replace(SELF_DEVELOPMENT, ' '), known);
  if (HELPING.test(fold(original)) && !HELPING.test(next)) found.push('participation devenue action');
  return found;
}

/* Pour une lettre : ses formules de politesse parlent d'équipe ou d'envie de progresser ; on y surveille
   le rôle que la personne s'attribue et les superlatifs sur elle-même. */
export const letterEscalations = (sentence: string, source: string): string[] =>
  added([...LEADING, ...BOOSTING.slice(0, 3)], fold(sentence), fold(source));

const FILLER = new Set(['de', 'du', 'des', 'un', 'une', 'la', 'le', 'les', 'en', 'et', 'd', 'l']);
/* « Diplômé d'un BUT informatique » : admis seulement si chaque mot qui suit (jusqu'à trois) se lit déjà dans le CV. */
function degreeAlreadyKnown(after: string, end: number, known: Set<string>): boolean {
  const next = tokens(after.slice(end, end + 60).split(/[.,;:()\n]/)[0] ?? '');
  const words = next.filter((w) => !FILLER.has(w)).slice(0, 3);
  return words.length > 0 && words.every((w) => known.has(w));
}
/* Un nom d'outil écrit « Node.js » dans le CV se retrouve sous « Node ». */
const spelledInSource = (term: string, source: string) =>
  new RegExp(`(?<![\\p{L}\\p{N}])${fold(term).replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:\\.(?:js|net|io))?(?![\\p{L}\\p{N}+#])`, 'u').test(fold(source));

export function inventions(after: string, rawSource: string): string[] {
  const source = withDerived(rawSource);
  const known = new Set(tokens(source));
  const figures = new Set(numbers(source));
  const found = new Set<string>();
  for (const n of numbers(after)) if (!figures.has(n)) found.add(n);
  for (const { term } of offerTerms(after)) if (!contains(source, term) && !spelledInSource(term, source)) found.add(term);
  for (const match of after.matchAll(PROPER)) {
    const parts = tokens(match[0]);
    if (parts.some((p) => p.length > 1 && !known.has(p))) found.add(match[0]);
  }
  for (const match of after.matchAll(CLAIMS)) {
    if (fold(source).includes(fold(match[0]))) continue;
    if (/^diplom/.test(fold(match[0])) && degreeAlreadyKnown(after, (match.index ?? 0) + match[0].length, known)) continue;
    found.add(match[0]);
  }
  return [...found];
}

/* Nombre de lettres à changer pour passer d'un mot à l'autre. */
function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next.push(Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1)));
    row = next;
  }
  return row[b.length]!;
}

/* Une correction d'orthographe garde les mêmes mots : à une ou deux lettres près, sans en ajouter. */
export function onlySpelling(after: string, before: string): boolean {
  const [a, b] = [tokens(after), tokens(before)];
  const close = (word: string, list: string[]) => list.some((other) => distance(word, other) <= (word.length > 4 ? 2 : 1));
  return Math.abs(a.length - b.length) <= 2 && a.every((w) => close(w, b)) && b.every((w) => close(w, a));
}

/* Des compétences peuvent être reclassées ou retirées, jamais ajoutées. */
export function onlyKnownSkills(after: string, before: string): boolean {
  const known = new Set(skillList(before).map(fold));
  return skillList(after).every((s) => known.has(fold(s)));
}
