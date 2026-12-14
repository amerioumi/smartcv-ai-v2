/* Reconnaissance d'un CV à partir de ses lignes, par des règles : titres de rubrique, dates, coordonnées.
   Règle absolue : chaque valeur vient mot pour mot du fichier. Ce qui n'est pas reconnu avec assez de
   certitude reste vide et figure dans « éléments non placés » : rien n'est deviné ni complété. */
import { emptyExperience, type Cv, type Education, type Experience } from '@/features/cv/model';
import { LIMITS } from '@/features/cv/validation';
import type { Line } from './types';

export type SectionId = 'header' | 'summary' | 'experiences' | 'education' | 'skills' | 'languages' | 'certifications' | 'other';
export type Parsed = {
  cv: Cv;
  /* Rubriques dont le titre a été reconnu. */
  headings: SectionId[];
  unplaced: string[];
  warnings: string[];
};

const HEADINGS: Record<Exclude<SectionId, 'header' | 'other'> | 'contact' | 'other', string> = {
  summary: 'profil|profil professionnel|resume|a propos|a propos de moi|presentation|objectif|objectif professionnel|summary|profile|about|about me|professional summary',
  experiences: 'experience|experiences|experience professionnelle|experiences professionnelles|parcours professionnel|parcours|work experience|professional experience|employment|employment history|emplois',
  education: 'formation|formations|formation et diplomes|diplomes|etudes|parcours academique|education|education and training',
  skills: 'competences|competences cles|competences techniques|competences professionnelles|savoir faire|expertise|skills|technical skills|outils|competences et outils|logiciels|informatique|competences informatiques',
  languages: 'langues|languages|langue|langues etrangeres|competences linguistiques',
  certifications: 'certifications|certification|certificats|habilitations|licences et certifications|formations complementaires',
  contact: 'contact|contacts|coordonnees',
  other: 'centres d interet|centre d interet|interets|loisirs|hobbies|projets|projects|references|benevolat|volunteering|publications|distinctions|activites|informations complementaires|divers|passions|realisations|associations|engagements',
};
const HEADING_OF = new Map(Object.entries(HEADINGS).flatMap(([id, names]) => names.split('|').map((n) => [n, id] as const)));

export const fold = (text: string) => text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function headingOf(text: string): string | undefined {
  if (text.length > 45) return undefined;
  let clean = fold(text).replace(/[^\p{L}\s]+/gu, ' ').replace(/\s+/g, ' ').trim();
  /* « E X P É R I E N C E S » : des lettres espacées reforment un mot. */
  if (/^(\p{L} ){3,}\p{L}$/u.test(clean)) clean = clean.replace(/ /g, '');
  return HEADING_OF.get(clean);
}

/* ---------- Dates ---------- */

const MONTH = '(?:janv(?:ier|\\.)?|f[ée]vr(?:ier|\\.)?|mars|avr(?:il|\\.)?|mai|juin|juil(?:let|\\.)?|ao[uû]t|sept(?:embre|\\.)?|oct(?:obre|\\.)?|nov(?:embre|\\.)?|d[ée]c(?:embre|\\.)?|january|february|march|april|may|june|july|august|september|october|november|december|jan\\.?|feb\\.?|mar\\.?|apr\\.?|jun\\.?|jul\\.?|aug\\.?|sep\\.?|dec\\.?)';
const POINT = `(?:${MONTH}\\s+|\\d{1,2}\\s*[/.]\\s*)?(?:19|20)\\d{2}`;
const END = `(?:${POINT}|aujourd['’]hui|pr[ée]sent|en cours|actuel(?:lement)?|ce jour|current|now)`;
const RANGE = `(?:(?:depuis|since)\\s+)?${POINT}(?:\\s*(?:-|–|—|à|au|to)\\s*${END})?`;
const WHOLE = new RegExp(`^\\(?\\s*(?:${RANGE})\\s*\\)?$`, 'i');
const TWO_POINTS = `(?:(?:depuis|since)\\s+${POINT}|${POINT}\\s*(?:-|–|—|à|au|to)\\s*${END})`;
const AT_END = [new RegExp(`\\(\\s*(${RANGE})\\s*\\)\\s*$`, 'i'), new RegExp(`(?:^|[\\s,|:])(${TWO_POINTS})\\s*$`, 'i'), new RegExp(`[,|]\\s*(${POINT})\\s*$`, 'i')];
const AT_START = new RegExp(`^(${TWO_POINTS})(?:\\s*[:|,–—-]\\s*|\\s+)`, 'i');

/* La période d'une ligne, et ce qui reste. Une année au milieu d'une phrase n'en est pas une. */
export function periodOf(text: string): { period: string; rest: string } | null {
  const parts = text.split('\t').map((p) => p.trim()).filter(Boolean);
  const own = parts.findIndex((p) => WHOLE.test(p));
  if (own >= 0) return { period: parts[own]!.replace(/^\(|\)$/g, '').trim(), rest: parts.filter((_, i) => i !== own).join('\t') };
  if (text.length > 140) return null;
  for (const pattern of AT_END) {
    const match = pattern.exec(text);
    if (match) return { period: match[1]!.trim(), rest: text.slice(0, match.index).replace(/[\s,|:(–—-]+$/, '') };
  }
  const start = AT_START.exec(text);
  return start ? { period: start[1]!.trim(), rest: text.slice(start[0].length).trim() } : null;
}

const splitTitle = (text: string) => text.split(/\t| [—–|] | - | chez | at | @ |, /).map((p) => p.trim()).filter(Boolean);

/* ---------- Lignes ---------- */

const MARKER = /^\s*(?:[•●▪◦‣∙·*»]|[-–—](?=\s))\s*/;
type Item = { text: string; bullet: boolean };
const toItem = (line: Line): Item => ({ text: line.text.replace(MARKER, '').trim(), bullet: Boolean(line.bullet) || MARKER.test(line.text) });
/* Une ligne qui commence en minuscule prolonge la précédente. */
const continues = (text: string) => /^[\p{Ll}(&]/u.test(text);
const headerLike = (item: Item | undefined) => Boolean(item && !item.bullet && item.text.length <= 90 && !/[.;:!?]$/.test(item.text) && !continues(item.text));

/* Deux dispositions existent : l'intitulé avant les dates, ou les dates en premier. La première entrée
   datée dit laquelle, et elle vaut pour toute la rubrique. */
function datedEntries(items: Item[]) {
  const dated = items.map((item) => (item.bullet ? null : periodOf(item.text)));
  const starts = dated.flatMap((d, i) => (d ? [i] : []));
  if (!starts.length) return null;
  const first = starts[0]!;
  const above = !dated[first]!.rest && headerLike(items[first - 1]);
  const entries = starts.map((start) => {
    const { period, rest } = dated[start]!;
    let head = splitTitle(rest);
    let from = start;
    if (!rest && above) {
      while (from - 1 >= 0 && start - from < 2 && !dated[from - 1] && headerLike(items[from - 1])) from--;
      head = items.slice(from, start).map((i) => i.text);
    }
    return { start, from, period, head, body: [] as Item[] };
  });
  entries.forEach((entry, i) => { entry.body = items.slice(entry.start + 1, entries[i + 1]?.from ?? items.length); });
  return { entries, before: items.slice(0, entries[0]!.from) };
}

function experiences(lines: Line[], unplaced: string[], warnings: string[]): Experience[] {
  const items = lines.map(toItem).filter((i) => i.text);
  if (!items.length) return [];
  const found = datedEntries(items);
  if (!found) warnings.push('Aucune date reconnue dans les expériences : vérifiez leur découpage.');
  const entries = found?.entries ?? [{ period: '', head: items.slice(0, 2).filter(headerLike).map((i) => i.text), body: [] as Item[] }];
  if (!found) entries[0]!.body = items.slice(entries[0]!.head.length);
  else unplaced.push(...found.before.map((i) => i.text));

  return entries.map(({ period, head, body }) => {
    const [first = '', ...others] = head;
    let role = first, company = others.join(', ');
    const rest = [...body];
    /* Sans intitulé sur la ligne des dates ni au-dessus, il est en dessous. */
    if (!role && headerLike(rest[0])) [role = '', company = ''] = splitTitle(rest.shift()!.text);
    if (!company && headerLike(rest[0]) && (rest.length === 1 || !rest[0]!.bullet)) company = rest.shift()!.text;
    const bullets: string[] = [];
    for (const item of rest) {
      if (!item.bullet && bullets.length && continues(item.text)) bullets[bullets.length - 1] += ` ${item.text}`;
      else bullets.push(item.text);
    }
    if (!role) warnings.push(`Intitulé de poste non reconnu${period ? ` pour la période « ${period} »` : ''}.`);
    return { role, company, period, bullets: bullets.join('\n') };
  });
}

function education(lines: Line[], unplaced: string[]): Education[] {
  const items = lines.map(toItem).filter((i) => i.text);
  const found = datedEntries(items);
  if (!found) {
    const out: Education[] = [];
    for (let i = 0; i < items.length; i += 2) out.push({ degree: items[i]!.text, school: items[i + 1]?.text ?? '', period: '' });
    return out;
  }
  unplaced.push(...found.before.map((i) => i.text));
  return found.entries.map(({ period, head, body }) => {
    const rest = [...body];
    const [first = '', ...others] = head;
    let degree = first, school = others.join(', ');
    if (!degree && rest.length) [degree = '', school = ''] = splitTitle(rest.shift()!.text);
    if (!school && rest.length) school = rest.shift()!.text;
    unplaced.push(...rest.map((i) => i.text));
    return { degree, school, period };
  });
}

function skills(lines: Line[]): string {
  const seen = new Set<string>();
  const all = lines.flatMap((l) => toItem(l).text.replace(/^[^:,\t]{2,30}:\s*/, '').split(/[\t,;•·|]|\s{2,}/)).map((s) => s.trim().replace(/\.$/, '')).filter(Boolean);
  return all.filter((s) => !seen.has(fold(s)) && Boolean(seen.add(fold(s)))).join(', ');
}

/* Les lignes repliées par la mise en page sont recollées ; les vrais paragraphes sont gardés. */
const paragraph = (lines: Line[]) => lines.map((l) => l.text.replace(/\t/g, ' ').trim()).filter(Boolean)
  .reduce((text, line) => (!text ? line : `${text}${/[.!?]$/.test(text) && !continues(line) ? '\n' : ' '}${line}`), '');

/* ---------- Langues, certifications, autres rubriques ---------- */

const LANGUAGE = /^(fran[cç]ais|anglais|espagnol|allemand|italien|portugais|arabe|berb[èe]re|amazigh|chinois|mandarin|japonais|cor[ée]en|russe|n[ée]erlandais|turc|polonais|english|french|spanish|german)\b/i;
const plain = (line: Line) => toItem(line).text.replace(/\t+/g, ' — ').trim();

/* « Anglais courant, espagnol scolaire » : une ligne par langue quand chaque partie en nomme une. */
function languageLines(lines: Line[]): string {
  return lines.flatMap((l) => {
    const text = toItem(l).text;
    const parts = text.split(/\t|[,;|•·]|\s{2,}/).map((p) => p.trim()).filter(Boolean);
    return parts.length > 1 && parts.every((p) => LANGUAGE.test(p)) ? parts : [plain(l)];
  }).filter(Boolean).join('\n');
}

const listed = (lines: Line[]) => lines.map(plain).filter(Boolean)
  .reduce<string[]>((all, text) => (all.length && continues(text) ? [...all.slice(0, -1), `${all.at(-1)} ${text}`] : [...all, text]), []).join('\n');

/* Un titre tout en capitales est remis en casse de phrase ; le mot lui-même ne change pas. */
const titleOf = (text: string) => { const clean = text.replace(/[\s:]+$/, '').trim(); return clean === clean.toUpperCase() ? clean.charAt(0) + clean.slice(1).toLowerCase() : clean; };

/* « Langues : anglais, arabe » écrit en une ligne, hors de toute rubrique titrée. */
const INLINE = /^([\p{L}’' ]{3,30}?)\s*:\s*(\S.*)$/u;

/* ---------- Identité ---------- */

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.\p{L}{2,}/u;
const PHONE = /(?<![\d@])(?:\+|00)?\(?\d[\d .()-]{7,}\d(?!\d)/;
const URL_LIKE = /(?:https?:\/\/|www\.|linkedin\.com|github\.com)\S*/gi;

const phoneOf = (text: string) => {
  const match = periodOf(text) ? null : PHONE.exec(text.replace(EMAIL, ' '));
  const digits = match?.[0].replace(/\D/g, '').length ?? 0;
  return match && digits >= 9 && digits <= 15 ? match[0].trim() : '';
};

function identity(header: Line[], everywhere: Line[], unplaced: string[]) {
  const email = [...header, ...everywhere].map((l) => EMAIL.exec(l.text)?.[0]).find(Boolean) ?? '';
  const phone = [...header, ...everywhere].map((l) => phoneOf(l.text)).find(Boolean) ?? '';

  let city = '';
  const texts: Line[] = [];
  let contactSeen = false;
  for (const line of header) {
    const isContact = EMAIL.test(line.text) || Boolean(phoneOf(line.text)) || new RegExp(URL_LIKE.source, 'i').test(line.text);
    const rest = line.text.replace(EMAIL, '\t').replace(phone || '\t', '\t').replace(URL_LIKE, '\t').split(/[\t|·•]| {3,}/).map((t) => t.replace(/^[\s,–—-]+|[\s,–—-]+$/g, '')).filter(Boolean);
    const place = rest.find((t) => /^(\d{5}\s+)?\p{Lu}[\p{L}'’ -]{1,40}(\s*\(\d{2,3}\))?$/u.test(t));
    /* La ville n'est retenue que parmi les coordonnées : ailleurs, ce pourrait être n'importe quoi. */
    if (!city && place && (isContact || (contactSeen && rest.length === 1))) { city = place; unplaced.push(...rest.filter((t) => t !== place)); }
    else if (isContact) unplaced.push(...rest);
    else texts.push(line);
    contactSeen ||= isContact;
  }

  const candidates = texts.filter((l) => !/^(curriculum vitae|cv)$/i.test(l.text.trim()));
  /* Un nom : deux à cinq mots, chacun avec une majuscule, particules mises à part. */
  const isName = (text: string) => {
    const words = text.trim().split(/\s+/);
    return words.length >= 2 && words.length <= 5 && text.length <= 60 && /^[\p{L}'’. -]+$/u.test(text)
      && words.every((w) => /^\p{Lu}/u.test(w) || /^(de|du|des|le|la|van|von|da|di|del|el|al|ben|bin|d['’]\p{Lu}.*)$/u.test(w));
  };
  const named = candidates.filter((l) => isName(l.text));
  const biggest = Math.max(0, ...named.map((l) => l.size ?? 0));
  const nameLine = named.find((l) => (l.size ?? 0) >= biggest) ?? named[0];
  const name = nameLine?.text.trim() ?? '';

  /* L'intitulé visé suit le nom. Sans nom reconnu, aucune ligne n'est prise pour un poste. */
  const after = candidates.slice(nameLine ? candidates.indexOf(nameLine) + 1 : 0);
  let title = '';
  if (nameLine && after[0] && after[0].text.length <= 120 && !/[.!?]$/.test(after[0].text)) {
    title = after.shift()!.text.replace(/\t/g, ' ').trim();
    while (after[0] && continues(after[0].text)) title += ` ${after.shift()!.text.trim()}`;
  }
  unplaced.push(...candidates.slice(0, nameLine ? candidates.indexOf(nameLine) : 0).map((l) => l.text), ...after.map((l) => l.text));
  return { name, title, email, phone, city };
}

/* ---------- Assemblage ---------- */

export function parseCv(lines: Line[], margins: string[] = []): Parsed {
  const sections: Record<Exclude<SectionId, 'other'>, Line[]> = { header: [], summary: [], experiences: [], education: [], skills: [], languages: [], certifications: [] };
  const others: { title: string; lines: Line[] }[] = [];
  const headings = new Set<SectionId>();
  const unplaced: string[] = [];
  const warnings: string[] = [];
  let current: SectionId = 'header';

  for (const line of lines) {
    if (line.boxed) warnings.push('Une partie du texte est dans des zones de texte, que beaucoup de logiciels ignorent.');
    const found = line.bullet ? undefined : headingOf(line.text);
    if (found) {
      current = found === 'contact' ? 'header' : (found as SectionId);
      if (current !== 'header') headings.add(current);
      if (current === 'other') others.push({ title: titleOf(line.text), lines: [] });
      continue;
    }
    const inline = INLINE.exec(toItem(line).text);
    const label = inline ? headingOf(inline[1]!) : undefined;
    if (label === 'languages' || label === 'certifications') { sections[label].push({ ...line, text: inline![2]! }); headings.add(label); }
    else if (label === 'other') others.push({ title: titleOf(inline![1]!), lines: [{ ...line, text: inline![2]! }] });
    else if (current === 'other') others.at(-1)!.lines.push(line);
    else sections[current].push(line);
  }

  const who = identity([...sections.header, ...margins.map((text) => ({ text }))], lines, unplaced);
  const cv: Cv = {
    ...who,
    summary: paragraph(sections.summary),
    experiences: experiences(sections.experiences, unplaced, warnings),
    education: education(sections.education, unplaced),
    skills: skills(sections.skills),
  };
  /* Ajoutés seulement s'ils existent. */
  const spoken = languageLines(sections.languages), certified = listed(sections.certifications);
  const extras = others.map((o) => ({ title: o.title, text: listed(o.lines) })).filter((o) => o.text);
  if (spoken) cv.languages = spoken;
  if (certified) cv.certifications = certified;
  if (extras.length) cv.extras = extras;

  if (!headings.has('experiences')) warnings.push('Aucune rubrique « Expériences » reconnue.');
  if (!headings.has('education')) warnings.push('Aucune rubrique « Formation » reconnue.');
  if (!cv.name) warnings.push('Nom non reconnu.');

  return { cv: fit(cv, warnings), headings: [...headings], unplaced: unplaced.map((t) => t.trim()).filter(Boolean).slice(0, 80), warnings: [...new Set(warnings)] };
}

/* Ramène le résultat aux limites de l'éditeur, en le signalant. */
function fit(cv: Cv, warnings: string[]): Cv {
  let cut = false;
  const max = (value: string, size: number) => { if (value.length > size) cut = true; return value.slice(0, size); };
  const line = (value: string) => max(value.replace(/\s+/g, ' ').trim(), LIMITS.line);
  if (cv.experiences.length > LIMITS.experiences || cv.education.length > LIMITS.education) cut = true;
  const result: Cv = {
    name: line(cv.name), title: line(cv.title), email: line(cv.email), phone: line(cv.phone), city: line(cv.city),
    summary: max(cv.summary, LIMITS.summary),
    experiences: cv.experiences.slice(0, LIMITS.experiences).map((x) => ({ role: line(x.role), company: line(x.company), period: line(x.period), bullets: max(x.bullets, LIMITS.bullets) })),
    education: cv.education.slice(0, LIMITS.education).map((x) => ({ degree: line(x.degree), school: line(x.school), period: line(x.period) })),
    skills: max(cv.skills, LIMITS.skills),
  };
  if (cv.languages) result.languages = max(cv.languages, LIMITS.languages);
  if (cv.certifications) result.certifications = max(cv.certifications, LIMITS.certifications);
  if (cv.extras) result.extras = cv.extras.slice(0, LIMITS.extras).map((e) => ({ title: line(e.title), text: max(e.text, LIMITS.extra) }));
  if ((cv.extras?.length ?? 0) > LIMITS.extras) cut = true;
  if (!result.experiences.length) result.experiences = [emptyExperience()];
  if (cut) warnings.push('Certains textes dépassaient les limites de l’éditeur et ont été raccourcis.');
  return result;
}
