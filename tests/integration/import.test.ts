/* Lecture réelle de fichiers PDF et Word, puis reconnaissance des rubriques. */
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { MODEL_IDS } from '../../src/features/cv/model';
import { demoCv } from '../../src/features/demo/data';
import { parseCv } from '../../src/features/import/parse';
import { plainText } from '../../src/features/import/types';
import { cvToDocx } from '../../src/server/docx';
import { extract } from '../../src/server/extract';
import sharp from 'sharp';
import { buildReport } from '../../src/features/ats/report';
import { OTHER_LAYOUT, pdfFrom, scannedPdf } from '../support/cvfile';
import { portrait } from '../support/images';

const read = async (file: Buffer) => { const result = await extract(file); return { result, ...parseCv(result.lines, result.margins) }; };
const flat = (text: string) => text.replace(/\s+/g, ' ');
/* Chaque valeur reconnue doit figurer dans le fichier : rien n'est inventé. */
const values = (cv: typeof demoCv) => [cv.name, cv.title, cv.email, cv.phone, cv.city, ...cv.experiences.flatMap((x) => [x.role, x.company, x.period]), ...cv.education.flatMap((x) => [x.degree, x.school, x.period]), ...cv.skills.split(', ')].filter(Boolean);

describe('import', { timeout: 60_000 }, () => {
  it('relit nos propres fichiers Word, pour les six modèles', async () => {
    for (const model of MODEL_IDS) {
      const { cv } = await read(await cvToDocx(demoCv, model, '#1f5fd6', 'CV'));
      expect(cv, model).toEqual(demoCv);
    }
  });

  it('lit un PDF d’une autre disposition sans rien inventer', async () => {
    const { result, cv, unplaced, warnings } = await read(await pdfFrom(OTHER_LAYOUT));
    expect(result).toMatchObject({ kind: 'pdf', pages: 1, columns: false, images: 0 });
    expect(cv).toMatchObject({
      name: 'Nadia Benali', title: 'Comptable confirmée', email: 'nadia.benali@example.org', phone: '+33 6 12 34 56 78', city: '31000 Toulouse',
      experiences: [
        { role: 'Comptable générale', company: 'Cabinet Ariège Conseil', period: '03/2019 – aujourd’hui', bullets: 'Clôture mensuelle de 12 dossiers\nPréparation des déclarations de TVA' },
        { role: 'Aide-comptable', company: 'Transports Garonne', period: '2016 - 2019', bullets: 'Saisie des factures fournisseurs' },
      ],
      education: [{ degree: 'DCG', school: 'Lycée Ozenne', period: '2016' }],
      skills: 'Sage 100, Excel, Fiscalité, Consolidation',
    });
    expect(cv.summary).toContain('clôtures mensuelles');
    /* Les langues sont rangées dans leur rubrique. */
    expect(cv.languages).toBe('Arabe courant\nanglais professionnel');
    expect(unplaced.join(' ')).not.toContain('Arabe');
    expect(warnings).toEqual([]);
    for (const value of values(cv)) expect(flat(plainText(result))).toContain(value);
  });

  it('laisse vide ce qu’il ne reconnaît pas', async () => {
    const { cv, unplaced, warnings } = await read(await pdfFrom('<p>Liste de courses</p><p>Pommes, poires et une baguette pour ce soir.</p>'));
    expect(cv).toMatchObject({ name: '', email: '', phone: '', city: '', summary: '', skills: '', education: [] });
    expect(cv.experiences).toEqual([{ role: '', company: '', period: '', bullets: '' }]);
    expect(unplaced.length + (cv.title ? 1 : 0)).toBeGreaterThan(0);
    expect(warnings).toContain('Aucune rubrique « Expériences » reconnue.');
  });

  it('refuse les autres formats, les fichiers abîmés, trop lourds ou piégés', async () => {
    const refused = (file: Buffer, code: string) => expect(extract(file)).rejects.toMatchObject({ code });
    await refused(Buffer.from('Bonjour'), 'FORMAT');
    await refused(Buffer.from('%PDF-1.7 rien du tout'), 'UNREADABLE');
    await refused(Buffer.alloc(5 * 1024 * 1024 + 1), 'TOO_BIG');
    const zip = new JSZip();
    zip.file('autre.txt', 'x');
    await refused(await zip.generateAsync({ type: 'nodebuffer' }), 'FORMAT');
    /* Quelques kilo-octets qui en donneraient des dizaines de mégaoctets une fois décompressés. */
    const bomb = new JSZip();
    bomb.file('word/document.xml', 'a'.repeat(40 * 1024 * 1024), { compression: 'DEFLATE' });
    await refused(await bomb.generateAsync({ type: 'nodebuffer', compression: 'DEFLATE' }), 'UNREADABLE');
  });
});

describe('documents numérisés et photos', () => {
  it('reconnaît le texte d’un PDF numérisé, sans le déclarer lisible par un logiciel', async () => {
    const file = await scannedPdf(OTHER_LAYOUT);
    const plain = await extract(file);
    expect(plain.lines).toEqual([]);
    const result = await extract(file, { ocr: true });
    expect(result).toMatchObject({ ocr: true, truncated: false });
    const { cv, headings } = parseCv(result.lines);
    expect([cv.name, cv.email]).toEqual(['Nadia Benali', 'nadia.benali@example.org']);
    expect(cv.experiences.map((x) => x.role)).toEqual(['Comptable générale', 'Aide-comptable']);
    const report = buildReport({ file: result, cv, headings });
    expect(report.rules.find((r) => r.id === 'texte')!.status).toBe('fail');
    expect(report.technical).toBeLessThanOrEqual(20);
  }, 90_000);

  it('propose la photo d’un PDF ou d’un Word, seulement quand on la demande', async () => {
    const photo = await sharp(await portrait(600, 800)).png().toBuffer();
    const pdf = await pdfFrom(`<img width="150" src="data:image/png;base64,${photo.toString('base64')}">${OTHER_LAYOUT}`);
    const docx = await cvToDocx(demoCv, 'colonne', '#1f5fd6', 'CV', { data: photo, width: 600, height: 800 });
    for (const file of [pdf, docx]) {
      expect((await extract(file)).photo).toBeUndefined();
      const found = (await extract(file, { photo: true })).photo!;
      expect((await sharp(Buffer.from(found, 'base64')).metadata()).format).toBe('jpeg');
    }
    expect((await extract(await pdfFrom(OTHER_LAYOUT), { photo: true })).photo).toBeUndefined();
  }, 90_000);
});
