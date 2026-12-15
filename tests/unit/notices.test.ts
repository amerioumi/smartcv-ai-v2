/* Rappels par e-mail : quels envois, à quelle heure, et ce que dit le message. */
import { describe, expect, it } from 'vitest';
import { type AppDoc } from '@/features/applications/model';
import { dueNotices, noticeText } from '@/features/applications/notices';

const app = (id: string, over: Partial<AppDoc> = {}): AppDoc => ({
  id, cvId: null, letterId: null, company: `Entreprise ${id}`, role: 'Designer', status: 'sent', offerUrl: '', offerText: '', contactName: 'Léa Martin', contactEmail: 'lea@exemple.fr', contactPhone: '01 02 03 04 05',
  notes: 'NOTE-CONFIDENTIELLE', appliedOn: '2030-03-01', followUpOn: null, interviewAt: null, archived: false, createdAt: '2030-01-01T00:00:00.000Z', updatedAt: '2030-01-01T00:00:00.000Z', ...over,
});
const NOW = new Date('2030-03-12T13:30:00Z'); /* 14 h 30 à Paris, le 12 mars 2030 */
const both = { followUp: true, interview: true };

describe('relances', () => {
  it('une relance échue ou du jour est envoyée, une relance future ne l’est pas', () => {
    const list = [app('late', { followUpOn: '2030-03-10' }), app('today', { followUpOn: '2030-03-12' }), app('later', { followUpOn: '2030-03-13' })];
    expect(dueNotices(list, both, NOW).map((n) => [n.app.id, n.kind, n.key])).toEqual([['late', 'followup', '2030-03-10'], ['today', 'followup', '2030-03-12']]);
  });
  it('rien pour une candidature archivée, refusée ou ayant reçu une offre', () => {
    const list = [app('a', { followUpOn: '2030-03-10', archived: true }), app('r', { status: 'rejected', followUpOn: '2030-03-10' }), app('o', { status: 'offer', followUpOn: '2030-03-10' })];
    expect(dueNotices(list, both, NOW)).toEqual([]);
  });
  it('une nouvelle échéance donne une nouvelle clé : la relance reprogrammée sera envoyée à son tour', () => {
    const first = dueNotices([app('x', { followUpOn: '2030-03-10' })], both, NOW)[0]!;
    const second = dueNotices([app('x', { followUpOn: '2030-03-12' })], both, NOW)[0]!;
    expect(first.key).not.toBe(second.key);
  });
});

describe('entretiens', () => {
  const interview = (id: string, at: string) => app(id, { status: 'interview', interviewAt: at });
  it('la veille et dans l’heure qui précède', () => {
    const list = [interview('eve', '2030-03-13 09:00'), interview('hour', '2030-03-12 15:00'), interview('later', '2030-03-12 17:00'), interview('past', '2030-03-12 14:00'), interview('far', '2030-03-15 09:00')];
    expect(dueNotices(list, both, NOW).map((n) => [n.app.id, n.kind])).toEqual([['eve', 'interview_eve'], ['hour', 'interview_hour']]);
  });
  it('une candidature qui n’est plus à l’étape « Entretien » ne déclenche rien', () => {
    expect(dueNotices([app('x', { status: 'rejected', interviewAt: '2030-03-13 09:00' })], both, NOW)).toEqual([]);
  });
});

describe('préférences et contenu', () => {
  const list = [app('f', { followUpOn: '2030-03-10' }), app('i', { status: 'interview', interviewAt: '2030-03-13 09:00' })];
  it('chaque rappel dépend de son propre choix', () => {
    expect(dueNotices(list, { followUp: true, interview: false }, NOW).map((n) => n.kind)).toEqual(['followup']);
    expect(dueNotices(list, { followUp: false, interview: true }, NOW).map((n) => n.kind)).toEqual(['interview_eve']);
    expect(dueNotices(list, { followUp: false, interview: false }, NOW)).toEqual([]);
  });
  it('le message n’emporte ni notes, ni recruteur, ni coordonnées', () => {
    for (const notice of dueNotices(list, both, NOW)) {
      const text = JSON.stringify(noticeText(notice));
      for (const secret of ['NOTE-CONFIDENTIELLE', 'Léa Martin', 'lea@exemple.fr', '01 02 03 04 05']) expect(text).not.toContain(secret);
      expect(text).toContain(notice.app.company);
    }
  });
});
