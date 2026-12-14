/* Fichier Word modifiable, à l'image du modèle choisi : mêmes marges, tailles et couleurs que la feuille
   de l'application, titres reconnus comme tels et vraies listes à puces.
   « Latéral » et « Bandeau » utilisent un tableau pour leurs aplats de couleur ; les autres tiennent sur
   une seule colonne de paragraphes, la forme la plus sûre pour un logiciel de recrutement. */
import 'server-only';
import {
  AlignmentType, BorderStyle, Document, Header, HeadingLevel, HeightRule, HorizontalPositionAlign, HorizontalPositionRelativeFrom, ImageRun,
  LineRuleType, Packer, PageBorderOffsetFrom, Paragraph, ShadingType, Table, TableCell, TableLayoutType, TableRow, TabStopType, TextRun,
  TextWrappingSide, TextWrappingType, VerticalAlign, VerticalPositionRelativeFrom, WidthType, type IRunOptions,
} from 'docx';
import { extraList, lines, skillList, type Cv, type Model } from '@/features/cv/model';

/* La feuille de l'application mesure 794 px pour 210 mm : 1 px vaut 0,75 point. */
const twips = (px: number) => Math.round(px * 15);
const half = (px: number) => Math.round(px * 1.5);
const PAGE = { width: 11906, height: 16838 };

const TEXT = '1C2430', MUTED = '4B5565', FAINT = '5B6575', RULE = 'DFE4EC', TAG = 'EEF2F8';

/* Mélange de deux couleurs, comme `color-mix` dans la feuille de style. */
const mix = (color: string, other: string, share: number) =>
  [0, 2, 4].map((i) => Math.round(parseInt(color.slice(i, i + 2), 16) * share + parseInt(other.slice(i, i + 2), 16) * (1 - share)).toString(16).padStart(2, '0')).join('').toUpperCase();

/* `data` : PNG déjà découpé à la forme du modèle ; dimensions en pixels d'origine. */
export type DocxPhoto = { data: Buffer; width: number; height: number };

/* Hauteur affichée, en pixels, comme dans la feuille de style. */
const PHOTO_HEIGHT: Record<Model, number> = { colonne: 112, classique: 120, lateral: 136, bandeau: 118, filet: 125, compact: 84 };

type Ink = { text: string; muted: string; accent: string; rule?: string; tag: string };

function layout(model: Model, accent: string) {
  const compact = model === 'compact';
  return {
    font: model === 'classique' ? 'Georgia' : 'Calibri',
    body: compact ? 12.5 : 13.5,
    name: compact ? 28 : model === 'lateral' ? 30 : 36,
    centered: model === 'classique',
    margin: compact ? { x: 44, y: 38 } : model === 'classique' ? { x: 72, y: 64 } : model === 'filet' ? { x: 68, y: 56 } : { x: 60, y: 56 },
    paper: { text: TEXT, muted: MUTED, accent, rule: model === 'filet' || compact ? undefined : RULE, tag: TAG } as Ink,
  };
}
type Layout = ReturnType<typeof layout>;

function picture(model: Model, photo: DocxPhoto, floating?: 'left' | 'right') {
  const height = PHOTO_HEIGHT[model];
  return new ImageRun({
    type: 'png', data: photo.data,
    transformation: { width: Math.round((height * photo.width) / photo.height), height },
    altText: { name: 'Photo', title: 'Photo', description: 'Photographie' },
    ...(floating ? {
      floating: {
        horizontalPosition: { relative: HorizontalPositionRelativeFrom.MARGIN, align: floating === 'left' ? HorizontalPositionAlign.LEFT : HorizontalPositionAlign.RIGHT },
        verticalPosition: { relative: VerticalPositionRelativeFrom.PARAGRAPH, offset: 0 },
        wrap: { type: TextWrappingType.SQUARE, side: floating === 'left' ? TextWrappingSide.RIGHT : TextWrappingSide.LEFT },
        margins: { left: 190500, right: 228600, bottom: 95250 },
      },
    } : {}),
  });
}

/* Nom, poste visé et coordonnées. */
function identity(cv: Cv, style: Layout, ink: Ink, { first, stacked }: { first?: ImageRun; stacked?: boolean } = {}) {
  const align = style.centered ? { alignment: AlignmentType.CENTER } : {};
  const contact = [cv.email, cv.phone, cv.city].filter(Boolean);
  return [
    new Paragraph({ ...align, heading: HeadingLevel.TITLE, children: [...(first ? [first] : []), new TextRun({ text: cv.name || 'Votre nom', color: ink.text })] }),
    ...(cv.title ? [new Paragraph({ ...align, children: [new TextRun({ text: cv.title, bold: true, color: ink.accent, size: half(16) })] })] : []),
    ...(stacked
      ? contact.map((value) => new Paragraph({ children: [new TextRun({ text: value, color: ink.muted, size: half(12) })] }))
      : contact.length ? [new Paragraph({ ...align, spacing: { before: twips(8) }, children: [new TextRun({ text: contact.join('   |   '), color: ink.muted, size: half(12) })] })] : []),
  ];
}

function sections(cv: Cv, style: Layout, ink: Ink, width: number) {
  const heading = (text: string) => new Paragraph({
    heading: HeadingLevel.HEADING_1,
    ...(ink.rule ? { border: { bottom: { style: BorderStyle.SINGLE, size: 9, color: ink.rule, space: 3 } } } : {}),
    ...(style.body === 12.5 && ink.rule === undefined ? { shading: { type: ShadingType.CLEAR, fill: mix(ink.accent, 'FFFFFF', 0.1) } } : {}),
    children: [new TextRun({ text, color: ink.accent })],
  });
  const entry = (what: string, when: string, where: string) => [
    new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: width }], keepNext: true, spacing: { before: twips(8) }, children: [new TextRun({ text: what, bold: true, color: ink.text }), ...(when ? [new TextRun({ text: `\t${when}`, color: ink.muted === MUTED ? FAINT : ink.muted, size: half(12) })] : [])] }),
    ...(where ? [new Paragraph({ keepNext: true, children: [new TextRun({ text: where, color: ink.muted, size: half(12.5) })] })] : []),
  ];
  const jobs = cv.experiences.filter((x) => x.role.trim() || x.company.trim() || x.bullets.trim());
  const schools = cv.education.filter((x) => x.degree.trim() || x.school.trim());
  const tags = skillList(cv.skills);
  const run = (options: IRunOptions) => new TextRun({ color: ink.text, ...options });

  const listed = (title: string, text: string) => (lines(text).length ? [heading(title), ...lines(text).map((l) => new Paragraph({ numbering: { reference: 'puces', level: 0 }, children: [run({ text: l })] }))] : []);

  return {
    languages: listed('Langues', cv.languages ?? ''),
    certifications: listed('Certifications', cv.certifications ?? ''),
    extras: extraList(cv).flatMap((e) => listed(e.title || 'Autres informations', e.text)),
    profile: cv.summary.trim() ? [heading('Profil'), ...cv.summary.split('\n').map((l) => new Paragraph({ children: [run({ text: l })] }))] : [],
    experiences: jobs.length ? [heading('Expériences'), ...jobs.flatMap((x) => [...entry(x.role, x.period, x.company), ...lines(x.bullets).map((l) => new Paragraph({ numbering: { reference: 'puces', level: 0 }, children: [run({ text: l })] }))])] : [],
    education: schools.length ? [heading('Formation'), ...schools.flatMap((x) => entry(x.degree, x.period, x.school))] : [],
    /* Des étiquettes à l'écran, séparées par un point médian pour rester lisibles une fois copiées. */
    skills: tags.length ? [heading('Compétences'), new Paragraph({
      spacing: { line: 340, lineRule: LineRuleType.AUTO },
      children: tags.flatMap((tag, i) => [...(i ? [run({ text: ' · ', color: ink.muted })] : []), run({ text: ` ${tag} `, size: half(12), shading: { type: ShadingType.CLEAR, fill: ink.tag } })]),
    })] : [],
  };
}

const none = { style: BorderStyle.NONE, size: 0, color: 'auto' } as const;
const noBorders = { top: none, bottom: none, left: none, right: none };

/* Cellule sans bordure ; marges en pixels de la feuille. */
const cell = (width: number, children: Paragraph[], pad: { top: number; bottom: number; left: number; right: number }, fill?: string) => new TableCell({
  width: { size: width, type: WidthType.DXA }, borders: noBorders, verticalAlign: VerticalAlign.TOP,
  margins: { marginUnitType: WidthType.DXA, top: twips(pad.top), bottom: twips(pad.bottom), left: twips(pad.left), right: twips(pad.right) },
  ...(fill ? { shading: { type: ShadingType.CLEAR, fill } } : {}),
  children: children.length ? children : [new Paragraph({})],
});

const table = (columns: number[], cells: TableCell[], options: { indent?: number; height?: number } = {}) => new Table({
  width: { size: columns.reduce((a, b) => a + b, 0), type: WidthType.DXA }, columnWidths: columns, layout: TableLayoutType.FIXED,
  indent: { size: options.indent ?? 0, type: WidthType.DXA },
  borders: { ...noBorders, insideHorizontal: none, insideVertical: none },
  rows: [new TableRow({ ...(options.height ? { height: { value: options.height, rule: HeightRule.ATLEAST } } : {}), children: cells })],
});

/* Un paragraphe presque invisible : Word en exige un après un tableau. */
const closing = () => new Paragraph({ spacing: { after: 0, line: 20, lineRule: LineRuleType.EXACT }, children: [] });

export function cvToDocx(cv: Cv, model: Model, accentColor: string, title: string, photo?: DocxPhoto): Promise<Buffer> {
  const accent = accentColor.replace('#', '').toUpperCase();
  const style = layout(model, accent);
  const { x, y } = style.margin;
  const textWidth = PAGE.width - 2 * twips(x);
  let children: (Paragraph | Table)[];
  /* Marge haute nulle pour que l'aplat touche le bord ; les pages suivantes retrouvent leur marge par l'en-tête. */
  let bleed: number | undefined;

  if (model === 'lateral') {
    const side = twips(250), main = PAGE.width - side;
    const dark = mix(accent, '000000', 0.92);
    const ink: Ink = { text: 'FFFFFF', muted: 'FFFFFF', accent: 'FFFFFF', rule: mix('FFFFFF', dark, 0.3), tag: mix('FFFFFF', dark, 0.16) };
    const aside = sections(cv, style, ink, side - twips(52));
    const body = sections(cv, style, style.paper, main - twips(72));
    bleed = 40;
    children = [
      table([side, main], [
        cell(side, [
          ...(photo ? [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: twips(20) }, children: [picture(model, photo)] })] : []),
          ...identity(cv, style, ink, { stacked: true }), ...aside.skills, ...aside.languages,
        ], { top: 52, bottom: 30, left: 26, right: 26 }, dark),
        cell(main, [...body.profile, ...body.experiences, ...body.education, ...body.certifications, ...body.extras], { top: 30, bottom: 30, left: 36, right: 36 }),
      ], { height: PAGE.height - 500 }),
      closing(),
    ];
  } else if (model === 'bandeau') {
    const ink: Ink = { text: 'FFFFFF', muted: 'FFFFFF', accent: 'FFFFFF', tag: TAG };
    const body = sections(cv, style, style.paper, textWidth);
    const side = photo ? twips(118 + x + 26) : 0;
    const pad = { top: 46, bottom: 30, left: x, right: photo ? 0 : x };
    bleed = y;
    children = [
      table(photo ? [PAGE.width - side, side] : [PAGE.width], [
        cell(PAGE.width - side, identity(cv, style, ink), pad, accent),
        ...(photo ? [cell(side, [new Paragraph({ alignment: AlignmentType.RIGHT, children: [picture(model, photo)] })], { top: 30, bottom: 20, left: 0, right: x }, accent)] : []),
      ], { indent: -twips(x) }),
      closing(),
      ...body.profile, ...body.experiences, ...body.education, ...body.skills, ...body.languages, ...body.certifications, ...body.extras,
    ];
  } else {
    const body = sections(cv, style, style.paper, textWidth);
    const floating = photo && !style.centered ? picture(model, photo, model === 'filet' ? 'left' : 'right') : undefined;
    const head = identity(cv, style, style.paper, { first: floating });
    children = [
      ...(photo && style.centered ? [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: twips(10) }, children: [picture(model, photo)] })] : []),
      ...head,
      ...(style.centered ? [new Paragraph({ spacing: { after: 0 }, border: { bottom: { style: BorderStyle.SINGLE, size: 12, color: accent, space: 8 } }, children: [] })] : []),
      ...body.profile, ...body.experiences, ...body.education, ...body.skills, ...body.languages, ...body.certifications, ...body.extras,
    ];
  }

  const top = bleed === undefined ? twips(y) : 0;
  const headerLine = (height: number) => new Header({ children: [new Paragraph({ spacing: { after: 0, line: height, lineRule: LineRuleType.EXACT }, children: [] })] });
  const side = model === 'lateral' || model === 'bandeau';

  const document = new Document({
    title, creator: cv.name || 'SmartCV AI',
    numbering: { config: [{ reference: 'puces', levels: [{ level: 0, format: 'bullet', text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: twips(17), hanging: twips(12) } } } }] }] },
    styles: {
      default: { document: { run: { font: style.font, size: half(style.body), color: TEXT, language: { value: 'fr-FR' } }, paragraph: { spacing: { after: 0, line: 276, lineRule: LineRuleType.AUTO } } } },
      paragraphStyles: [
        { id: 'Title', name: 'Title', basedOn: 'Normal', next: 'Normal', run: { size: half(style.name), bold: true }, paragraph: { spacing: { after: twips(4), line: 240, lineRule: LineRuleType.AUTO } } },
        { id: 'Heading1', name: 'heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: half(11.5), bold: true, color: accent, allCaps: true, characterSpacing: 16 }, paragraph: { spacing: { before: twips(style.body === 12.5 ? 14 : 22), after: twips(8) }, keepNext: true } },
      ],
    },
    sections: [{
      properties: {
        ...(bleed === undefined ? {} : { titlePage: true }),
        page: {
          size: { width: PAGE.width, height: PAGE.height },
          margin: { top, bottom: side ? (model === 'lateral' ? 0 : twips(y)) : twips(y), left: model === 'lateral' ? 0 : twips(x), right: model === 'lateral' ? 0 : twips(x), header: 0, footer: 0 },
          ...(model === 'filet' ? { borders: { pageBorders: { offsetFrom: PageBorderOffsetFrom.PAGE }, pageBorderLeft: { style: BorderStyle.SINGLE, size: 96, color: accent, space: 0 } } } : {}),
        },
      },
      ...(bleed === undefined ? {} : { headers: { first: headerLine(20), default: headerLine(twips(bleed)) } }),
      children,
    }],
  });
  return Packer.toBuffer(document);
}

/* Lettre : des paragraphes simples, aux mêmes marges et au même interligne que le PDF. */
export function letterToDocx(body: string, title: string): Promise<Buffer> {
  return Packer.toBuffer(new Document({
    title, creator: 'SmartCV AI',
    styles: { default: { document: { run: { font: 'Calibri', size: 22, color: TEXT, language: { value: 'fr-FR' } }, paragraph: { spacing: { after: 0, line: 276, lineRule: LineRuleType.AUTO } } } } },
    sections: [{
      properties: { page: { size: { width: PAGE.width, height: PAGE.height }, margin: { top: 1134, bottom: 1134, left: 1247, right: 1247 } } },
      children: body.replace(/\r/g, '').split('\n').map((line) => new Paragraph({ children: [new TextRun(line)] })),
    }],
  }));
}
