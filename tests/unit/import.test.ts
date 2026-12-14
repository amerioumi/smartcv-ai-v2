import { describe, expect, it } from 'vitest';
import { headingOf, parseCv, periodOf } from '../../src/features/import/parse';

const lines = (text: string) => text.trim().split('\n').map((t) => ({ text: t.trim() }));

describe('reconnaissance d’un CV', () => {
  it('reconnaît les titres de rubrique, accents, casse et lettres espacées compris', () => {
    expect(headingOf('EXPÉRIENCES PROFESSIONNELLES')).toBe('experiences');
    expect(headingOf('E X P É R I E N C E S')).toBe('experiences');
    expect(headingOf('Formation :')).toBe('education');
    expect(headingOf('Skills')).toBe('skills');
    expect(headingOf('Refonte de l’expérience client')).toBeUndefined();
  });

  it('isole les périodes, sans prendre une année citée dans une phrase', () => {
    expect(periodOf('Chargée de projet\tjanv. 2020 – mars 2022')).toEqual({ period: 'janv. 2020 – mars 2022', rest: 'Chargée de projet' });
    expect(periodOf('Vendeur, Maison Duval (2018 - 2019)')).toEqual({ period: '2018 - 2019', rest: 'Vendeur, Maison Duval' });
    expect(periodOf('2015 – 2017 : Licence de droit')).toEqual({ period: '2015 – 2017', rest: 'Licence de droit' });
    expect(periodOf('BTS Commerce, 2014')).toEqual({ period: '2014', rest: 'BTS Commerce' });
    expect(periodOf('Depuis 2021')).toEqual({ period: 'Depuis 2021', rest: '' });
    expect(periodOf('Migration réussie de la base clients en 2020 sans coupure')).toBeNull();
  });

  it('prend l’intitulé au-dessus des dates quand le CV est disposé ainsi, sans voler la puce précédente', () => {
    const { cv } = parseCv(lines(`
      Paul Martin
      Expérience
      Cuisinier
      Brasserie du Port
      2020 – 2023
      • Préparation de 80 couverts par service.
      Commis de cuisine
      Hôtel Bellevue
      2018 – 2020
      • Mise en place et plonge.`));
    expect(cv.experiences).toEqual([
      { role: 'Cuisinier', company: 'Brasserie du Port', period: '2020 – 2023', bullets: 'Préparation de 80 couverts par service.' },
      { role: 'Commis de cuisine', company: 'Hôtel Bellevue', period: '2018 – 2020', bullets: 'Mise en place et plonge.' },
    ]);
  });

  it('ne prend ni une rubrique inconnue ni une phrase pour une identité', () => {
    const { cv, unplaced } = parseCv(lines('Liste de courses\nPommes et poires pour ce soir'));
    expect([cv.name, cv.email, cv.phone, cv.city]).toEqual(['', '', '', '']);
    expect(unplaced.join(' ')).toContain('Liste de courses');
  });
});

describe('langues, certifications et autres rubriques', () => {
  const read = (...texts: string[]) => parseCv(texts.map((text) => ({ text }))).cv;
  it('les range sans rien ajouter', () => {
    const cv = read('Nadia Benali', 'Langues', 'Anglais courant, espagnol scolaire', 'Arabe : langue maternelle', 'CERTIFICATIONS', '• TOEIC 905 (2022)', '• Certification Scrum Master', 'Centres d’intérêt', 'Randonnée, photographie', 'Projets', 'Refonte du site d’une association');
    expect(cv.languages).toBe('Anglais courant\nespagnol scolaire\nArabe : langue maternelle');
    expect(cv.certifications).toBe('TOEIC 905 (2022)\nCertification Scrum Master');
    expect(cv.extras).toEqual([{ title: 'Centres d’intérêt', text: 'Randonnée, photographie' }, { title: 'Projets', text: 'Refonte du site d’une association' }]);
  });
  it('reconnaît les rubriques écrites sur une seule ligne', () => {
    const cv = read('Nadia Benali', 'Compétences', 'Excel, Sage', 'Langues : anglais, arabe', 'Loisirs : échecs');
    expect([cv.skills, cv.languages, cv.extras]).toEqual(['Excel, Sage', 'anglais\narabe', [{ title: 'Loisirs', text: 'échecs' }]]);
  });
  it('n’ajoute pas de champ quand le CV n’en a pas', () => {
    const cv = read('Nadia Benali', 'Compétences', 'Excel');
    expect('languages' in cv || 'certifications' in cv || 'extras' in cv).toBe(false);
  });
});
