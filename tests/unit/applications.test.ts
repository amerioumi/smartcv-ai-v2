/* Candidatures : validation, recherche, filtres, tri, rappels et statistiques (fonctions pures). */
import { describe, expect, it } from 'vitest';
import { addDays, applicationInput, dayLabel, emptyInput, filterApps, inputOf, momentLabel, noFilters, parisNow, reminders, sortApps, statsOf, type AppDoc, type AppEvent } from '@/features/applications/model';

const NOW = new Date('2030-03-12T10:30:00Z'); /* 11 h 30 à Paris, le 12 mars 2030 */
const app = (id: string, over: Partial<AppDoc> = {}): AppDoc => ({
  id, cvId: null, letterId: null, company: `Entreprise ${id}`, role: 'Designer', status: 'todo', offerUrl: '', offerText: '', contactName: '', contactEmail: '', contactPhone: '', notes: '',
  appliedOn: null, followUpOn: null, interviewAt: null, archived: false, createdAt: '2030-01-01T00:00:00.000Z', updatedAt: '2030-01-01T00:00:00.000Z', ...over,
});
const event = (applicationId: string, toStatus: AppEvent['toStatus']): AppEvent => ({ id: `${applicationId}-${toStatus}`, applicationId, kind: 'status', fromStatus: null, toStatus, at: '2030-01-01T00:00:00.000Z' });

describe('validation', () => {
  it('accepte une saisie complète et normalise l’entretien', () => {
    const parsed = applicationInput.parse({ ...emptyInput('sent'), company: ' Lumen ', role: 'Designer', offerUrl: 'https://exemple.fr/o', contactEmail: 'a@b.fr', appliedOn: '2030-03-01', interviewAt: '2030-03-14T14:00' });
    expect(parsed).toMatchObject({ company: 'Lumen', interviewAt: '2030-03-14 14:00', status: 'sent' });
  });
  it.each([
    ['entreprise vide', { company: '  ' }], ['poste vide', { role: '' }], ['statut inconnu', { status: 'perdue' }], ['adresse dangereuse', { offerUrl: 'javascript:alert(1)' }],
    ['adresse sans protocole', { offerUrl: 'exemple.fr' }], ['e-mail invalide', { contactEmail: 'a@' }], ['date impossible', { appliedOn: '2030-02-30' }], ['date mal écrite', { followUpOn: '12/03/2030' }],
    ['heure impossible', { interviewAt: '2030-03-14T25:99' }], ['notes trop longues', { notes: 'x'.repeat(4001) }],
  ])('refuse : %s', (_, bad) => {
    expect(applicationInput.safeParse({ ...emptyInput(), company: 'A', role: 'B', ...bad }).success).toBe(false);
  });
  it('relit une candidature enregistrée pour le formulaire', () => {
    expect(inputOf(app('1', { interviewAt: '2030-03-14 14:00', appliedOn: '2030-03-01' }))).toMatchObject({ interviewAt: '2030-03-14T14:00', appliedOn: '2030-03-01', followUpOn: '' });
  });
});

describe('dates de Paris', () => {
  it('donne le jour et l’heure de Paris, quel que soit le fuseau du serveur', () => {
    expect(parisNow(NOW)).toEqual({ day: '2030-03-12', time: '11:30' });
    expect(parisNow(new Date('2030-03-12T23:30:00Z')).day).toBe('2030-03-13');
    expect(addDays('2030-02-25', 7)).toBe('2030-03-04');
  });
  it('écrit les dates en français', () => {
    expect(dayLabel('2030-03-01')).toBe('1 mars 2030');
    expect(momentLabel('2030-03-14 14:00')).toBe('jeudi 14 mars, 14 h');
    expect(momentLabel('2030-03-14 09:05')).toBe('jeudi 14 mars, 09 h 05');
  });
});

describe('recherche, filtres et tri', () => {
  const list = [
    app('a', { company: 'Atelier Sillage', role: 'Product Designer', status: 'todo', updatedAt: '2030-03-01T00:00:00.000Z', cvId: 'cv1' }),
    app('b', { company: 'Étoile Média', role: 'UX designer', status: 'sent', followUpOn: '2030-03-10', updatedAt: '2030-03-05T00:00:00.000Z', contactName: 'Inès Moreau' }),
    app('c', { company: 'Banque Delta', role: 'Analyste', status: 'interview', interviewAt: '2030-03-20 10:00', followUpOn: '2030-03-15', updatedAt: '2030-03-03T00:00:00.000Z', notes: 'Rappeler le recruteur' }),
    app('d', { company: 'Ferme Numérique', status: 'rejected', followUpOn: '2030-03-01', archived: true }),
    app('e', { company: 'Horizon', role: 'Analyste', status: 'offer', followUpOn: '2030-03-01' }),
  ];
  it('cherche sans accent ni casse, dans l’entreprise, le poste, le contact et les notes', () => {
    const find = (query: string) => filterApps(list, { ...noFilters, query }, '2030-03-12').map((a) => a.id);
    expect(find('etoile')).toEqual(['b']);
    expect(find('INES moreau')).toEqual(['b']);
    expect(find('recruteur')).toEqual(['c']);
    expect(find('designer')).toEqual(['a', 'b']);
    expect(find('designer product')).toEqual(['a']);
  });
  it('sépare les actives des archivées', () => {
    expect(filterApps(list, noFilters, '2030-03-12').map((a) => a.id)).toEqual(['a', 'b', 'c', 'e']);
    expect(filterApps(list, { ...noFilters, archived: true }, '2030-03-12').map((a) => a.id)).toEqual(['d']);
  });
  it('filtre par étape et par CV', () => {
    expect(filterApps(list, { ...noFilters, status: 'sent' }, '2030-03-12').map((a) => a.id)).toEqual(['b']);
    expect(filterApps(list, { ...noFilters, cvId: 'cv1' }, '2030-03-12').map((a) => a.id)).toEqual(['a']);
  });
  it('les relances à faire excluent les suivis fermés et les relances futures', () => {
    expect(filterApps(list, { ...noFilters, due: true }, '2030-03-12').map((a) => a.id)).toEqual(['b']);
  });
  it('trie par date de modification, entreprise, relance ou entretien', () => {
    const ids = (sort: Parameters<typeof sortApps>[1]) => sortApps(list.filter((a) => !a.archived), sort).map((a) => a.id);
    expect(ids('recent')[0]).toBe('b');
    expect(ids('company')).toEqual(['a', 'c', 'b', 'e']);
    expect(ids('followup').slice(0, 2)).toEqual(['b', 'c']);
    expect(ids('interview')[0]).toBe('c');
  });
});

describe('rappels', () => {
  const list = [
    app('late', { status: 'sent', followUpOn: '2030-03-10' }),
    app('today', { status: 'sent', followUpOn: '2030-03-12' }),
    app('soon', { status: 'sent', followUpOn: '2030-03-18' }),
    app('far', { status: 'sent', followUpOn: '2030-04-18' }),
    app('closed', { status: 'rejected', followUpOn: '2030-03-10' }),
    app('archived', { status: 'sent', followUpOn: '2030-03-10', archived: true }),
    app('interview', { status: 'interview', interviewAt: '2030-03-13 09:00' }),
    app('over', { status: 'interview', interviewAt: '2030-03-12 09:00' }),
    app('later', { status: 'interview', interviewAt: '2030-03-12 15:00' }),
    app('next-month', { status: 'interview', interviewAt: '2030-04-02 15:00' }),
  ];
  it('liste les relances échues ou proches et les entretiens des sept prochains jours, dans l’ordre', () => {
    expect(reminders(list, NOW).map((r) => [r.app.id, r.kind, r.late])).toEqual([
      ['late', 'followup', true], ['today', 'followup', false], ['later', 'interview', false], ['interview', 'interview', false], ['soon', 'followup', false],
    ]);
  });
  it('ignore les suivis fermés, archivés, lointains et les entretiens passés', () => {
    const ids = reminders(list, NOW).map((r) => r.app.id);
    for (const hidden of ['far', 'closed', 'archived', 'over', 'next-month']) expect(ids).not.toContain(hidden);
  });
});

describe('statistiques', () => {
  const list = [
    app('1', { status: 'todo' }),
    app('2', { status: 'sent', followUpOn: '2030-03-10' }),
    app('3', { status: 'interview', interviewAt: '2030-03-20 10:00' }),
    app('4', { status: 'rejected' }), /* envoyée, puis en entretien, puis refusée */
    app('5', { status: 'offer' }),
    app('6', { status: 'sent', archived: true }),
  ];
  const history = [event('2', 'sent'), event('3', 'sent'), event('3', 'interview'), event('4', 'sent'), event('4', 'interview'), event('4', 'rejected'), event('5', 'sent'), event('5', 'offer')];
  it('compte l’état actuel et les étapes atteintes un jour', () => {
    const stats = statsOf(list, history, NOW);
    expect(stats).toMatchObject({ active: 5, archived: 1, byStatus: { todo: 1, sent: 1, interview: 1, offer: 1, rejected: 1 } });
    /* L'archivée (envoyée) compte dans l'entonnoir : elle a bien été envoyée. */
    expect(stats.reached).toEqual({ sent: 5, interview: 3, offer: 1 });
    expect(stats.interviewRate).toBe(60);
    /* Le refus après entretien est aussi une réponse : 3 entretiens (dont 1 refusé) ; aucun refus sans entretien ici. */
    expect(stats.responseRate).toBe(60);
    expect(stats.dueFollowUps).toBe(1);
    expect(stats.upcomingInterviews).toBe(1);
    expect(stats.next?.id).toBe('3');
  });
  it('distingue le taux de réponse (entretien, offre ou refus) du taux de conversion en entretien', () => {
    const sentOnly = [app('a', { status: 'sent' }), app('b', { status: 'sent' }), app('c', { status: 'rejected' }), app('d', { status: 'interview' }), app('e', { status: 'offer' })];
    const stats = statsOf(sentOnly, [], NOW);
    /* 5 envoyées ; réponses : refus, entretien, offre = 3 ; entretiens : entretien et offre = 2. */
    expect(stats.responseRate).toBe(60);
    expect(stats.interviewRate).toBe(40);
    expect(statsOf([app('z', { status: 'sent' })], [], NOW)).toMatchObject({ responseRate: 0, interviewRate: 0 });
  });
  it('sans candidature, tout vaut zéro et aucun taux n’est inventé', () => {
    expect(statsOf([], [], NOW)).toMatchObject({ active: 0, reached: { sent: 0, interview: 0, offer: 0 }, responseRate: null, interviewRate: null, dueFollowUps: 0, upcomingInterviews: 0, next: null });
  });
  it('une offre ou un entretien suppose l’envoi, même sans événement d’envoi', () => {
    expect(statsOf([app('x', { status: 'offer' })], [], NOW).reached).toEqual({ sent: 1, interview: 1, offer: 1 });
  });
});
