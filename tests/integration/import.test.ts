/* Lecture réelle de fichiers PDF et Word, puis reconnaissance des rubriques. */
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { MODEL_IDS } from '../../src/features/cv/model';
import { demoCv } from '../../src/features/demo/data';
import { parseCv } from '../../src/features/import/parse';
import { plainText } from '../../src/features/import/types';
import { cvToDocx } from '../../src/server/docx';
import { extract } from '../../src/server/extract';
import { OTHER_LAYOUT, pdfFrom } from '../support/cvfile';

const read = async (file: Buffer) => { const result = await extract(file); return { result, ...parseCv(result.lines, result.margins) }; };
const flat = (text: string) => text.replace(/\s+/g, ' ');
/* Chaque valeur reconnue doit figurer dans le fichier : rien n'est inventé. */
const values = (cv: typeof demoCv) => [cv.name, cv.title, cv.email, cv.phone, cv.city, ...cv.experiences.flatMap((x) => [x.role, x.company, x.period]), ...cv.education.flatMap((x) => [x.degree, x.school, x.period]), ...cv.skills.split(', ')].filter(Boolean);

describe('import', () => {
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
    /* Ce que notre éditeur ne sait pas ranger reste visible. */
    expect(unplaced.join(' ')).toContain('Arabe courant');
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
