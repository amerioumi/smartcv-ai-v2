/* Adéquation à une offre : on relève les termes de l'annonce par des règles, puis on cherche lesquels se
   trouvent dans le CV. La liste est montrée en entier et chacun peut écarter un terme sans rapport.
   Aucun terme n'est jamais ajouté au CV. */
import { fold } from '@/features/import/parse';

export type Term = { term: string; weight: number; found: string[]; ignored: boolean };
export type Match = { score: number | null; terms: Term[] };

/* Savoir-faire et outils courants, de métiers variés. Les variantes d'un même terme sont séparées par « = ». */
const LEXICON = `gestion de projet=conduite de projet|management|management d'équipe=encadrement d'équipe|relation client|service client|vente|négociation commerciale=négociation|prospection|marketing digital|référencement=seo|réseaux sociaux=community management|communication|rédaction|comptabilité|contrôle de gestion|paie|fiscalité|consolidation|trésorerie|audit|facturation|recrutement|formation|droit du travail|logistique|approvisionnement|gestion des stocks|achats|qualité|sécurité|hygiène|haccp|maintenance|production|amélioration continue=lean|agile=méthodes agiles|scrum|kanban|excel|word|powerpoint|outlook|google workspace|sap|sage|salesforce|hubspot|jira|confluence|trello|notion|figma|sketch|photoshop|illustrator|indesign|premiere pro|autocad|solidworks|revit|wordpress|shopify|google analytics|google ads|power bi|tableau software|python|java|javascript|typescript|react|angular|vue.js|node.js|php|symfony|c#|c++|.net|sql|postgresql|mysql|mongodb|git|docker|kubernetes|aws|azure|linux|html|css|api rest=rest api|devops|cybersécurité|réseaux|support utilisateur=helpdesk|analyse de données=data analysis|statistiques|machine learning|design system|prototypage|recherche utilisateur=user research|tests utilisateurs=user testing|accessibilité|ux design=expérience utilisateur|ui design|design thinking|anglais=english|espagnol|allemand|italien|arabe|autonomie|rigueur|travail en équipe=esprit d'équipe|sens de l'organisation=organisation|adaptabilité|leadership|permis b|caces|soins|accueil|secrétariat|saisie|planification|budget|reporting|événementiel|cuisine|service en salle|caisse|merchandising|btp|électricité|plomberie|soudure`
  .split('|').map((entry) => entry.split('='));

const STOP = new Set(`a ai au aux avec avez avoir avons bon bonne ce ces cet cette chez comme d dans de des du elle en entre es est et etes etre fait faire il ils j je l la le les leur leurs lui ma mais mes mon ne nos notre nous on ont ou par pas plus pour qu que qui s sa sans se ses si son sont sous sur ta te tes toi ton tous tout toute toutes tres tu un une vos votre vous y the and or of to in for with on at by from as is are be you your we our will an it this that
poste profil recherche recherchons equipe equipes entreprise societe mission missions offre salaire cdi cdd stage alternance an ans annee annees mois experience experiences candidat candidate candidature h f hf rejoindre rejoignez plus ainsi afin vos nos etre serez aurez disposez idealement souhaite souhaitee requis requise competences competence qualites maitrise connaissance connaissances bonne excellente capacite sens travail metier secteur activite activites client clients projet projets niveau formation diplome environnement outils outil responsable charge chargee assistant assistante vie temps plein partiel region ville france paris lyon taches tache role travailler participer assurer realiser mettre suivi place lieu type contrat description informations avantages tickets restaurant mutuelle teletravail`.split(/\s+/));

const words = (text: string) => fold(text).replace(/[’']/g, ' ').match(/[\p{L}\p{N}][\p{L}\p{N}+#.]*/gu)?.map((w) => w.replace(/\.+$/, '')) ?? [];
/* Singulier et pluriel se valent. */
const stem = (word: string) => (word.length > 3 ? word.replace(/[sx]$/, '') : word);
const key = (text: string) => ` ${words(text).map(stem).join(' ')} `;
/* Le premier mot d'une variante de chaque entrée, pour la reconnaître dans un texte. */
const variants = (term: string) => LEXICON.find((v) => v.some((x) => key(x) === key(term))) ?? [term];

export const contains = (text: string, term: string) => { const hay = key(text); return variants(term).some((v) => hay.includes(key(v))); };

const REQUIRED = /profil|comp[ée]tence|requis|ma[îi]tris|vous (avez|[êe]tes|disposez|justifiez)|qualification|pr[ée]requis|requirements|skills|you (have|are)/i;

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
    else if (line.trim().length < 60 && /avantages|nous offrons|à propos|notre entreprise|qui sommes/i.test(line)) required = false;
    const hay = key(line);
    for (const entry of LEXICON) {
      const variant = entry.find((v) => hay.includes(key(v)));
      if (!variant) continue;
      /* Écrit comme dans l'annonce quand on le retrouve tel quel (« Figma » plutôt que « figma »). */
      const written = new RegExp(variant.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/'/g, '[’\']'), 'i').exec(line)?.[0];
      bump(written ?? variant, 2);
    }
    /* Noms d'outils et sigles que le lexique ignore : « SIRH », « QuickBooks », « ISO 9001 ». */
    for (const match of line.matchAll(/(?<=[\s,(/:])(?:\p{Lu}{2,}\d*|\p{Lu}\p{Ll}+\p{Lu}\p{L}*)(?: \d{3,5})?(?=[\s,).;/]|$)/gu))
      if (!STOP.has(fold(match[0])) && !/^(CDI|CDD|RH|HF|BAC|RTT)$/i.test(match[0])) bump(match[0], 2);
  }
  /* Les mots qui reviennent dans l'annonce. */
  const frequency = new Map<string, { word: string; n: number }>();
  for (const word of offer.match(/\p{L}{4,}/gu) ?? []) {
    const id = stem(fold(word));
    if (STOP.has(fold(word)) || STOP.has(id)) continue;
    frequency.set(id, { word: word.toLowerCase(), n: (frequency.get(id)?.n ?? 0) + 1 });
  }
  const covered = [...found.keys()].join(' ');
  for (const { word, n } of [...frequency.values()].sort((a, b) => b.n - a.n))
    if (n >= 3 && found.size < 20 && !covered.includes(` ${stem(fold(word))} `)) found.set(key(word), { term: word, weight: 1, count: n });

  return [...found.values()].map(({ term, weight, count }) => ({ term, weight: weight + Math.min(2, count - 1) })).sort((a, b) => b.weight - a.weight || a.term.localeCompare(b.term, 'fr')).slice(0, 20);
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
