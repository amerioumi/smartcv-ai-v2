/* Adéquation à une offre : on relève les termes de l'annonce par des règles, puis on cherche lesquels se
   trouvent dans le CV. La liste est montrée en entier et chacun peut écarter un terme sans rapport.
   Aucun terme n'est jamais ajouté au CV. */
import { fold } from '@/features/import/parse';
import { LEXICON, PROPER_ONLY } from './lexicon';

export type Term = { term: string; weight: number; found: string[]; ignored: boolean };
export type Match = { score: number | null; terms: Term[] };

const STOP = new Set(`a ai au aux avec avez avoir avons bon bonne ce ces cet cette chez comme d dans de des du elle en entre es est et etes etre fait faire il ils j je l la le les leur leurs lui ma mais mes mon ne nos notre nous on ont ou par pas plus pour qu que qui s sa sans se ses si son sont sous sur ta te tes toi ton tous tout toute toutes tres tu un une vos votre vous y the and or of to in for with on at by from as is are be you your we our will an it this that
poste profil recherche recherchons equipe equipes entreprise societe mission missions offre salaire cdi cdd stage alternance an ans annee annees mois experience experiences candidat candidate candidature h f hf rejoindre rejoignez plus ainsi afin vos nos etre serez aurez disposez idealement souhaite souhaitee requis requise competences competence qualites maitrise connaissance connaissances bonne excellente capacite sens travail metier secteur activite activites client clients projet projets niveau formation diplome environnement outils outil responsable charge chargee assistant assistante vie temps plein partiel region ville france paris lyon taches tache role travailler participer assurer realiser mettre suivi place lieu type contrat description informations avantages tickets restaurant mutuelle teletravail`.split(/\s+/));

/* « .NET » garde son point, sans quoi il se confondrait avec « salaire net ». */
const words = (text: string) => fold(text).replace(/(^|[\s,(/])\.net\b/g, '$1dotnet').replace(/[’']/g, ' ').match(/[\p{L}\p{N}][\p{L}\p{N}+#.]*/gu)?.map((w) => w.replace(/\.+$/, '')) ?? [];
/* Singulier et pluriel se valent. */
const stem = (word: string) => (word.length > 3 ? word.replace(/[sx]$/, '') : word);
const key = (text: string) => ` ${words(text).map(stem).join(' ')} `;
const INDEX = new Map(LEXICON.flatMap((entry) => entry.map((v) => [key(v), entry] as const)));
/* Toutes les écritures d'un terme : « CRM » se retrouve dans « gestion de la relation client ». */
const variants = (term: string) => INDEX.get(key(term)) ?? [term];

export const contains = (text: string, term: string) => { const hay = key(text); return variants(term).some((v) => hay.includes(key(v))); };

const REQUIRED = /profil|comp[ée]tence|requis|ma[îi]tris|vous (avez|[êe]tes|disposez|justifiez)|qualification|pr[ée]requis|requirements|skills|you (have|are)/i;
const OPTIONAL_PART = /avantages|nous offrons|à propos|notre entreprise|qui sommes/i;

/* Après ces tournures vient souvent une liste d'outils : « maîtrise de X, Y et Z », « Logiciels : … ». */
const LIST_AFTER = /(?:ma[îi]tris\p{L}*|connaissances?|exp[ée]rience (?:avec|sur|de)|utilis\p{L}+|pratique|logiciels?|outils?|technologies|environnement technique|stack)\s*(?::|\bde\b|\bdes?\b|\bdu\b|\bd['’]|\ben\b)?\s*([^.;!?\n]+)/giu;
/* Un nom propre d'outil : « Webflow », « Power Automate », « S/4HANA », « Node.js », « C++ ». */
const TOOL = /^(?:\p{Lu}[\p{L}\p{N}]*(?:[./+#-][\p{L}\p{N}+#]*)*|\p{L}+\.(?:js|net|io)|[A-Z]\+\+|[A-Z]#)(?: (?:\p{Lu}[\p{L}\p{N}]*|\d{1,4})){0,2}$/u;
const ACRONYM = /(?<=^|[\s,(/:'’])(?:\p{Lu}{2,}\d*(?:[/&-]\p{Lu}+\d*)*|\p{Lu}\p{Ll}+\p{Lu}\p{L}*|\p{Lu}+\d+\p{Lu}+)(?: \d{3,5})?(?=$|[\s,).;/:])/gu;
/* Sigles d'annonce qui ne sont pas des compétences. */
const NOT_SKILL = /^(cdi|cdd|rh|hf|h\/f|f\/h|bac|rtt|tt|sa|sas|sarl|eur|k€|ke|ttc|ht|pme|eti|bts|dut|but|cv|asap|idf)$/i;

export function offerTerms(offer: string): { term: string; weight: number }[] {
  const found = new Map<string, { term: string; weight: number; count: number }>();
  let required = false;
  const bump = (term: string, base: number) => {
    const id = key(variants(term)[0]!);
    const known = found.get(id);
    const weight = base + (required ? 2 : 0);
    if (known) { known.count++; known.weight = Math.max(known.weight, weight); }
    else found.set(id, { term, weight, count: 1 });
  };

  for (const line of offer.split(/\n|(?<=[.!?])\s+/)) {
    if (!line.trim()) continue;
    /* Un titre comme « Votre profil » ouvre la partie des exigences. */
    if (line.trim().length < 60 && REQUIRED.test(line)) required = true;
    else if (line.trim().length < 60 && OPTIONAL_PART.test(line)) required = false;
    const hay = key(line);
    const hits: { term: string; matched: string }[] = [];
    for (const entry of LEXICON) {
      const present = entry.filter((v) => hay.includes(key(v)));
      if (!present.length) continue;
      /* Écrit comme dans l'annonce quand on le retrouve tel quel (« Figma » plutôt que « figma »). */
      const written = present.map((v) => new RegExp(v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, '[’\']'), 'i').exec(line)?.[0]).find(Boolean);
      if (PROPER_ONLY.has(entry[0]!) && !/^\p{Lu}/u.test(written ?? '')) continue;
      hits.push({ term: written ?? present[0]!, matched: key(present[0]!) });
    }
    /* L'expression la plus longue l'emporte : « React Native » n'est pas en plus « React ». */
    const kept = hits.filter((h) => !hits.some((o) => o.matched !== h.matched && o.matched.includes(h.matched)));
    for (const hit of kept) bump(hit.term, 2);

    const covered = () => [...found.keys()].join('|') + kept.map((h) => h.matched).join('|');
    const unknown = (candidate: string) => !STOP.has(fold(candidate)) && !NOT_SKILL.test(candidate) && !covered().includes(key(candidate));
    for (const match of line.matchAll(ACRONYM)) if (unknown(match[0])) bump(match[0], 2);
    for (const list of line.matchAll(LIST_AFTER)) {
      for (const part of list[1]!.split(/,|\/(?=\s)|\s(?:et|ou|and|or)\s|[()•]/)) {
        const candidate = part.trim().replace(/^(?:le|la|les|l['’]|de|des|du|d['’]|un|une|logiciels?|outils?)\s+/i, '').replace(/[:\s]+$/, '');
        /* « Nous », « Vous », un début de phrase : écartés par la liste des mots courants. */
        if (TOOL.test(candidate) && candidate.length > 1 && unknown(candidate) && !STOP.has(fold(candidate.split(' ')[0]!))) bump(candidate, 2);
      }
    }
  }
  /* Les mots qui reviennent dans l'annonce. */
  const frequency = new Map<string, { word: string; n: number }>();
  for (const word of offer.match(/\p{L}{4,}/gu) ?? []) {
    const id = stem(fold(word));
    if (STOP.has(fold(word)) || STOP.has(id)) continue;
    frequency.set(id, { word: word.toLowerCase(), n: (frequency.get(id)?.n ?? 0) + 1 });
  }
  const covered = [...found.keys()].flatMap((k) => [k, ...(INDEX.get(k) ?? []).map(key)]).join(' ');
  for (const { word, n } of [...frequency.values()].sort((a, b) => b.n - a.n))
    if (n >= 3 && found.size < 30 && !covered.includes(` ${stem(fold(word))} `)) found.set(key(word), { term: word, weight: 1, count: n });

  return [...found.values()].map(({ term, weight, count }) => ({ term, weight: weight + Math.min(2, count - 1) })).sort((a, b) => b.weight - a.weight || a.term.localeCompare(b.term, 'fr')).slice(0, 30);
}

/* `parts` : les rubriques du CV, pour dire où chaque terme a été trouvé. */
export function matchOffer(offer: string, parts: [label: string, text: string][], ignored: readonly string[] = []): Match | null {
  if (!offer.trim()) return null;
  const skip = new Set(ignored.map(fold));
  const terms: Term[] = offerTerms(offer).map(({ term, weight }) => ({ term, weight, found: parts.filter(([, text]) => contains(text, term)).map(([label]) => label), ignored: skip.has(fold(term)) }));
  const counted = terms.filter((t) => !t.ignored);
  const total = counted.reduce((sum, t) => sum + t.weight, 0);
  /* Moins de trois termes : l'annonce est trop courte pour qu'un pourcentage ait un sens. */
  return { terms, score: counted.length < 3 ? null : Math.round((100 * counted.filter((t) => t.found.length).reduce((sum, t) => sum + t.weight, 0)) / total) };
}
