/* La structure du fichier Word, modèle par modèle. */
import JSZip from 'jszip';
import { describe, expect, it } from 'vitest';
import { MODEL_IDS, type Model } from '../../src/features/cv/model';
import { demoCv } from '../../src/features/demo/data';
import { cvToDocx } from '../../src/server/docx';

const read = async (model: Model) => {
  const zip = await JSZip.loadAsync(await cvToDocx(demoCv, model, '#0f6b5c', 'CV'));
  return zip.file('word/document.xml')!.async('string');
};
const textOf = (xml: string) => [...xml.matchAll(/<w:t(?: [^>]*)?>([^<]*)<\/w:t>/g)].map((m) => m[1]).join(' ');

describe('export Word', () => {
  it('garde tout le contenu, des titres reconnus et de vraies listes, quel que soit le modèle', async () => {
    for (const model of MODEL_IDS) {
      const xml = await read(model);
      const text = textOf(xml);
      for (const part of ['Camille Durand', 'Studio Méridienne', 'Agence Boréale', 'Master Design', 'Figma'])
        expect(text, `${model} : ${part}`).toContain(part);
      expect(xml, model).toContain('w:val="Heading1"');
      expect(xml, model).toContain('<w:numPr>');
      /* Dates alignées à droite. */
      expect(xml, model).toMatch(/<w:tab w:val="right" w:pos="\d+"\/>/);
    }
  });

  it('reprend les signes distinctifs de chaque modèle', async () => {
    const xml = Object.fromEntries(await Promise.all(MODEL_IDS.map(async (m) => [m, await read(m)] as const))) as Record<Model, string>;
    /* Tableau réservé aux deux modèles à aplat de couleur. */
    for (const model of MODEL_IDS) expect(xml[model].includes('<w:tbl>'), model).toBe(model === 'lateral' || model === 'bandeau');
    expect(xml.bandeau).toContain('w:fill="0F6B5C"');
    expect(xml.lateral).toContain('w:fill="0E6255"');
    expect(xml.filet).toMatch(/<w:pgBorders[^>]*>.*<w:left [^>]*w:color="0F6B5C"/s);
    expect(xml.classique).toContain('w:val="center"');
    /* « Colonne » reste le plus simple à lire pour un logiciel. */
    expect(textOf(xml.colonne).indexOf('Profil')).toBeLessThan(textOf(xml.colonne).indexOf('Expériences'));
  });
});
