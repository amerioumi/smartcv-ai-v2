/* Fichier Word modifiable : une seule colonne, des titres reconnus comme tels, de vraies listes à puces.
   La mise en page est volontairement plus simple que celle du PDF. La photo, facultative, est ancrée en
   marge (centrée au-dessus du nom pour « classique »), à la forme du modèle. */
import 'server-only';
import { AlignmentType, Document, HeadingLevel, HorizontalPositionAlign, HorizontalPositionRelativeFrom, ImageRun, Packer, Paragraph, TabStopType, TextRun, TextWrappingSide, TextWrappingType, VerticalPositionRelativeFrom } from 'docx';
import { lines, skillList, type Cv, type Model } from '@/features/cv/model';

const PAGE = { width: 11906, height: 16838, margin: 1134 };
const TEXT_WIDTH = PAGE.width - 2 * PAGE.margin;

/* `data` : PNG déjà découpé à la forme voulue ; dimensions en pixels d'origine. */
export type DocxPhoto = { data: Buffer; width: number; height: number; model: Model };

/* Hauteur de la photo sur la page, en pixels à 96 par pouce (environ 3 cm). */
const PHOTO_HEIGHT = 118;

function picture(photo: DocxPhoto) {
  const centered = photo.model === 'classique';
  const left = photo.model === 'filet';
  return new ImageRun({
    type: 'png', data: photo.data,
    transformation: { width: Math.round((PHOTO_HEIGHT * photo.width) / photo.height), height: PHOTO_HEIGHT },
    altText: { name: 'Photo', title: 'Photo', description: 'Photographie' },
    ...(centered ? {} : {
      floating: {
        horizontalPosition: { relative: HorizontalPositionRelativeFrom.MARGIN, align: left ? HorizontalPositionAlign.LEFT : HorizontalPositionAlign.RIGHT },
        verticalPosition: { relative: VerticalPositionRelativeFrom.MARGIN, offset: 0 },
        wrap: { type: TextWrappingType.SQUARE, side: left ? TextWrappingSide.RIGHT : TextWrappingSide.LEFT },
        margins: { left: 180000, right: 180000, bottom: 90000 },
      },
    }),
  });
}

export function cvToDocx(cv: Cv, accent: string, title: string, photo?: DocxPhoto): Promise<Buffer> {
  const color = accent.replace('#', '');
  const heading = (text: string) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun(text)] });
  const entry = (what: string, when: string, where: string) => [
    new Paragraph({ tabStops: [{ type: TabStopType.RIGHT, position: TEXT_WIDTH }], keepNext: true, spacing: { before: 120 }, children: [new TextRun({ text: what, bold: true }), ...(when ? [new TextRun({ text: `\t${when}`, color: '5B6575' })] : [])] }),
    ...(where ? [new Paragraph({ keepNext: true, children: [new TextRun({ text: where, color: '4B5565' })] })] : []),
  ];
  const jobs = cv.experiences.filter((x) => x.role.trim() || x.company.trim() || x.bullets.trim());
  const schools = cv.education.filter((x) => x.degree.trim() || x.school.trim());
  const contact = [cv.email, cv.phone, cv.city].filter(Boolean).join('  |  ');
  const skills = skillList(cv.skills);

  const body = [
    ...(photo?.model === 'classique' ? [new Paragraph({ alignment: AlignmentType.CENTER, children: [picture(photo)] })] : []),
    new Paragraph({ heading: HeadingLevel.TITLE, children: [...(photo && photo.model !== 'classique' ? [picture(photo)] : []), new TextRun(cv.name || 'Votre nom')] }),
    ...(cv.title ? [new Paragraph({ children: [new TextRun({ text: cv.title, bold: true, color, size: 26 })] })] : []),
    ...(contact ? [new Paragraph({ children: [new TextRun(contact)] })] : []),
    ...(cv.summary.trim() ? [heading('Profil'), ...cv.summary.split('\n').map((l) => new Paragraph(l))] : []),
    ...(jobs.length ? [heading('Expériences'), ...jobs.flatMap((x) => [...entry(x.role, x.period, x.company), ...lines(x.bullets).map((l) => new Paragraph({ text: l, numbering: { reference: 'puces', level: 0 } }))])] : []),
    ...(schools.length ? [heading('Formation'), ...schools.flatMap((x) => entry(x.degree, x.period, x.school))] : []),
    ...(skills.length ? [heading('Compétences'), new Paragraph(skills.join(', '))] : []),
  ];

  const document = new Document({
    title, creator: cv.name || 'SmartCV AI',
    numbering: { config: [{ reference: 'puces', levels: [{ level: 0, format: 'bullet', text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 360, hanging: 240 } } } }] }] },
    styles: {
      default: { document: { run: { font: 'Calibri', size: 21, language: { value: 'fr-FR' } }, paragraph: { spacing: { after: 40 } } } },
      paragraphStyles: [
        { id: 'Title', name: 'Title', basedOn: 'Normal', next: 'Normal', run: { size: 52, bold: true }, paragraph: { spacing: { after: 60 } } },
        { id: 'Heading1', name: 'heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { size: 24, bold: true, color, allCaps: true }, paragraph: { spacing: { before: 260, after: 100 }, keepNext: true, border: { bottom: { style: 'single', size: 6, color: 'DFE4EC', space: 2 } } } },
      ],
    },
    sections: [{ properties: { page: { size: { width: PAGE.width, height: PAGE.height }, margin: { top: PAGE.margin, bottom: PAGE.margin, left: PAGE.margin, right: PAGE.margin } } }, children: body }],
  });
  return Packer.toBuffer(document);
}
