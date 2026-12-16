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

/* ---------- Correction d'orthographe ----------
   Une correction ne dit rien de nouveau : chaque mot du texte corrigé est un mot du texte d'origine, mal écrit.
   Le contrôle aligne donc les deux textes mot à mot. Il accepte l'accent, la ponctuation, la casse, l'apostrophe,
   l'accord, la conjugaison, la lettre en trop, en moins ou permutée, le mot coupé ou collé à tort, et un mot-outil
   oublié ou en double. Il refuse tout autre mot, tout chiffre modifié, et tout titre, rang ou niveau qui ne vient pas
   d'une simple faute de frappe (« junior » ne devient pas « senior », « responsble » devient « responsable »). */

/* Mots-outils dont l'oubli ou la répétition est une faute courante. */
const SPELL_FILLER = new Set(['le', 'la', 'les', 'l', 'un', 'une', 'des', 'du', 'de', 'd', 'au', 'aux', 'a', 'en', 'et', 'se', 's', 'ne', 'n', 'ce', 'c', 'j', 'je', 'me', 'm', 'te', 't']);
const CLAIM_WORD = /^(master|licence|doctorat|mba|bts|dut|but|diplom|ingenieur|certifi|bilingue|expert|responsable|directeur|directrice|manager|chef|senior|junior|stagiaire|alternan)/;
/* Les mots, sans accent ni casse. Une élision (« d'expérience », « j'ai ») est un mot-outil et un mot : « d'expérience » ajouté devant « experience » n'est donc qu'un mot-outil de plus. « aujourd'hui » reste un seul mot. */
const wordsOf = (text: string) => fold(text).replace(/aujourd['’`]hui/g, 'aujourdhui').replace(/(^|[^\p{L}])([ldjmtsnc])['’`]/gu, '$1$2 ').replace(/[’'`]/g, '').split(/[^\p{L}\p{N}]+/u).filter(Boolean);
const hasDigit = (word: string) => /\d/.test(word);

/* Nombre de modifications d'une lettre (ajout, retrait, remplacement) ou de deux lettres voisines permutées. */
function typoDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0]![j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
    d[i]![j] = Math.min(d[i - 1]![j]! + 1, d[i]![j - 1]! + 1, d[i - 1]![j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1));
    if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i]![j] = Math.min(d[i]![j]!, d[i - 2]![j - 2]! + 1);
  }
  return d[a.length]![b.length]!;
}

/* Deux écritures du même mot : au plus une faute (mots courts) ou deux (autres), même première lettre pour un mot long, nombres identiques. */
function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  if (hasDigit(a) || hasDigit(b)) return false;
  const longest = Math.max(a.length, b.length);
  if (longest >= 5 && a[0] !== b[0]) return false;
  const distance = typoDistance(a, b);
  /* Un long mot qui prend une terminaison d'accord (mensuel, mensuelles) garde la même racine. */
  if (longest >= 8 && distance <= 3 && (a.startsWith(b.slice(0, longest - 3)) || b.startsWith(a.slice(0, longest - 3)))) return true;
  return distance <= (longest <= 4 ? 1 : 2);
}

/* Mots collés ou séparés : la même suite de lettres, ou à une lettre près si elle est longue (sinon « marque et » passerait pour « marque »). */
const joined = (a: string, b: string) => a === b || (Math.max(a.length, b.length) >= 8 && !hasDigit(a + b) && a[0] === b[0] && typoDistance(a, b) <= 1);

const isRisky = (word: string) => CLAIM_WORD.test(word) || [...LEADING, ...OWNING, ...BOOSTING, ...RESULTS].some(([, roots]) => roots.test(word));

type Step = { kind: 'pair' | 'merge' | 'split' | 'drop' | 'add'; from: string; to: string };

/* Aligne les mots d'origine `A` et les mots corrigés `B`. Rend les appariements, ou null si les textes ne se
   correspondent pas. Les mots-outils ajoutés ou retirés sont comptés (`spare`) et limités. */
function align(A: string[], B: string[]): { steps: Step[]; spare: number } | null {
  const n = A.length, m = B.length, INF = Number.POSITIVE_INFINITY;
  const cost = Array.from({ length: n + 1 }, () => Array<number>(m + 1).fill(INF));
  const next: Step['kind'][][] = Array.from({ length: n + 1 }, () => Array<Step['kind']>(m + 1).fill('pair'));
  cost[n]![m] = 0;
  for (let i = n; i >= 0; i--) for (let j = m; j >= 0; j--) {
    if (i === n && j === m) continue;
    let best = INF, pick: Step['kind'] = 'pair';
    const take = (value: number, kind: Step['kind']) => { if (value < best) { best = value; pick = kind; } };
    if (i < n && j < m && sameWord(A[i]!, B[j]!)) take(cost[i + 1]![j + 1]!, 'pair');
    if (i + 1 < n && j < m && joined(A[i]! + A[i + 1]!, B[j]!)) take(cost[i + 2]![j + 1]!, 'merge');
    if (i < n && j + 1 < m && joined(A[i]!, B[j]! + B[j + 1]!)) take(cost[i + 1]![j + 2]!, 'split');
    if (i < n && (SPELL_FILLER.has(A[i]!) || (i > 0 && A[i] === A[i - 1]))) take(1 + cost[i + 1]![j]!, 'drop');
    if (j < m && SPELL_FILLER.has(B[j]!)) take(1 + cost[i]![j + 1]!, 'add');
    cost[i]![j] = best;
    next[i]![j] = pick;
  }
  if (cost[0]![0] === INF) return null;
  const steps: Step[] = [];
  for (let i = 0, j = 0; i < n || j < m;) {
    const kind = next[i]![j]!;
    if (kind === 'pair') { steps.push({ kind, from: A[i]!, to: B[j]! }); i++; j++; }
    else if (kind === 'merge') { steps.push({ kind, from: A[i]! + A[i + 1]!, to: B[j]! }); i += 2; j++; }
    else if (kind === 'split') { steps.push({ kind, from: A[i]!, to: B[j]! + B[j + 1]! }); i++; j += 2; }
    else if (kind === 'drop') { steps.push({ kind, from: A[i]!, to: '' }); i++; }
    else { steps.push({ kind, from: '', to: B[j]! }); j++; }
  }
  return { steps, spare: cost[0]![0]! };
}

/* Ce qui, dans `after`, dépasse une correction d'orthographe de `before`. Vide : la correction est acceptée. */
export function spellingProblems(after: string, before: string): string[] {
  const A = wordsOf(before), B = wordsOf(after);
  const aligned = align(A, B);
  if (!aligned) {
    const stray = B.filter((w) => !A.some((o) => sameWord(o, w)) && !SPELL_FILLER.has(w));
    return [`plus qu'une correction d'orthographe${stray.length ? ` : ${[...new Set(stray)].slice(0, 4).join(', ')}` : ''}`];
  }
  if (aligned.spare > 2 + Math.floor(A.length / 12)) return ['trop de mots ajoutés ou retirés pour une correction'];
  /* Retirer un mot-outil et en ajouter un autre, c'est remplacer un mot (« et » par « à ») : une reformulation, pas une faute. */
  if (aligned.steps.some((s) => s.kind === 'drop' && s.from !== '') && aligned.steps.some((s) => s.kind === 'add')) return ['un mot remplacé par un autre : ce n’est pas une faute d’orthographe'];
  /* Un titre, un rang ou un niveau ne naît pas d'une faute qui change deux lettres : seule la coquille d'une lettre l'explique. */
  const risky = aligned.steps.filter((s) => s.kind !== 'drop' && s.kind !== 'add' && s.from !== s.to && isRisky(s.to) && !isRisky(s.from) && typoDistance(s.from, s.to) > 1);
  return risky.map((s) => `mot de rang, de titre ou de niveau modifié : « ${s.from} » en « ${s.to} »`);
}

export const onlySpelling = (after: string, before: string) => spellingProblems(after, before).length === 0;

/* Des compétences peuvent être reclassées ou retirées, jamais ajoutées. */
export function onlyKnownSkills(after: string, before: string): boolean {
  const known = new Set(skillList(before).map(fold));
  return skillList(after).every((s) => known.has(fold(s)));
}
