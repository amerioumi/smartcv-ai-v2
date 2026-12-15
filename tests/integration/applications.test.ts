/* Candidatures : persistance, isolement strict entre comptes, historique, règles de suivi et export. */
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.APP_URL = 'http://localhost:3000';
process.env.EMAIL_TRANSPORT = 'outbox';

const run = Date.now().toString(36);
const [alice, bob] = [`alice-app-${run}`, `bob-app-${run}`];
const code = (value: string) => expect.objectContaining({ code: value });
const base = { company: 'Studio Lumen', role: 'Designer produit', status: 'todo' as const, cvId: null, letterId: null, offerUrl: '', offerText: '', contactName: '', contactEmail: '', contactPhone: '', notes: '', appliedOn: '', followUpOn: '', interviewAt: '' };

let apps: typeof import('@/features/applications/store');
let letters: typeof import('@/features/letters/store');
let cvs: typeof import('@/features/cv/store');
let account: typeof import('@/features/account/data');
let db: typeof import('@/server/db/client');

beforeAll(async () => {
  apps = await import('@/features/applications/store');
  letters = await import('@/features/letters/store');
  cvs = await import('@/features/cv/store');
  account = await import('@/features/account/data');
  db = await import('@/server/db/client');
  for (const id of [alice, bob]) await db.getPool().query('insert into "user" (id, name, email) values ($1, $1, $2)', [id, `${id}@test.local`]);
});
afterAll(async () => {
  await db.getPool().query('delete from "user" where id in ($1, $2)', [alice, bob]);
  await db.getPool().end();
});

describe('persistance et historique', () => {
  it('crée, relit et modifie une candidature, avec toutes ses informations', async () => {
    const cv = await cvs.createCv(alice, {});
    const letter = await letters.saveLetter(alice, { id: null, cvId: cv.id, company: 'Studio Lumen', role: 'Designer', tone: 'sobre', length: 'courte', body: 'Madame, Monsieur,' });
    const { app, history } = await apps.createApplication(alice, { ...base, cvId: cv.id, letterId: letter.id, offerUrl: 'https://exemple.fr/offre', offerText: 'Nous cherchons…', contactName: 'Léa Martin', contactEmail: 'lea@exemple.fr', contactPhone: '01 02 03 04 05', notes: 'Appeler mardi', interviewAt: '2030-03-14T14:00' });
    expect(history.map((e) => [e.kind, e.toStatus])).toEqual([['created', 'todo']]);
    const [read] = await apps.listApplications(alice);
    expect(read).toMatchObject({ id: app.id, cvId: cv.id, letterId: letter.id, contactName: 'Léa Martin', contactEmail: 'lea@exemple.fr', notes: 'Appeler mardi', interviewAt: '2030-03-14 14:00', archived: false });
    const changed = await apps.updateApplication(alice, app.id, { ...base, company: 'Lumen SAS', role: 'Lead design', notes: 'Rappelé' });
    expect(changed.app).toMatchObject({ company: 'Lumen SAS', cvId: null, letterId: null, notes: 'Rappelé' });
    expect(changed.history).toHaveLength(1);
  });

  it('chaque changement de statut est daté dans l’historique, et ne change rien d’autre', async () => {
    const { app } = await apps.createApplication(alice, { ...base, company: 'Nova Santé', notes: 'À garder' });
    const sent = await apps.moveApplication(alice, app.id, 'sent');
    await apps.moveApplication(alice, app.id, 'interview');
    const last = await apps.moveApplication(alice, app.id, 'rejected');
    expect(last.app).toMatchObject({ status: 'rejected', notes: 'À garder', company: 'Nova Santé' });
    expect(last.history.map((e) => [e.kind, e.fromStatus, e.toStatus])).toEqual([['created', null, 'todo'], ['status', 'todo', 'sent'], ['status', 'sent', 'interview'], ['status', 'interview', 'rejected']]);
    expect(sent.app.appliedOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    /* Redéposer au même endroit n'ajoute rien. */
    expect((await apps.moveApplication(alice, app.id, 'rejected')).history).toHaveLength(4);
  });

  it('l’envoi date la candidature et programme une relance à sept jours ; une réponse définitive la supprime', async () => {
    const { app } = await apps.createApplication(alice, { ...base, company: 'Orbe', appliedOn: '2030-01-10' });
    const sent = await apps.moveApplication(alice, app.id, 'sent');
    expect(sent.app).toMatchObject({ appliedOn: '2030-01-10', followUpOn: '2030-01-17' });
    const offer = await apps.moveApplication(alice, app.id, 'offer');
    expect(offer.app.followUpOn).toBeNull();
    const own = await apps.createApplication(alice, { ...base, company: 'Choix', status: 'sent', appliedOn: '2030-02-01', followUpOn: '2030-02-03' });
    expect(own.app.followUpOn).toBe('2030-02-03');
  });

  it('une relance enregistrée fixe la suivante, l’archivage se défait, la suppression efface l’historique', async () => {
    const { app } = await apps.createApplication(alice, { ...base, company: 'Delta', status: 'sent', appliedOn: '2030-01-01' });
    const followed = await apps.followUp(alice, app.id, '2030-01-20');
    expect(followed.app.followUpOn).toBe('2030-01-20');
    expect(followed.history.at(-1)?.kind).toBe('followup');
    expect((await apps.archiveApplication(alice, app.id, true)).app.archived).toBe(true);
    const back = await apps.archiveApplication(alice, app.id, false);
    expect(back.app.archived).toBe(false);
    expect(back.history.map((e) => e.kind)).toEqual(['created', 'followup', 'archived', 'restored']);
    await apps.deleteApplication(alice, app.id);
    expect(await apps.getHistory(alice, app.id)).toEqual([]);
    expect((await apps.listApplications(alice)).some((a) => a.id === app.id)).toBe(false);
  });

  it('refuse les saisies invalides', async () => {
    for (const bad of [{ company: ' ' }, { role: '' }, { status: 'inconnu' }, { offerUrl: 'javascript:alert(1)' }, { contactEmail: 'pas-un-mail' }, { followUpOn: '2030-02-31' }, { interviewAt: 'demain' }, { notes: 'x'.repeat(4001) }]) {
      await expect(apps.createApplication(alice, { ...base, ...bad })).rejects.toEqual(code('INVALID'));
    }
    await expect(apps.moveApplication(alice, (await apps.listApplications(alice))[0]!.id, 'archivée')).rejects.toEqual(code('INVALID'));
  });
});

describe('isolement entre comptes', () => {
  it('une candidature n’est ni lue, ni modifiée, ni déplacée, ni archivée, ni supprimée par un autre compte', async () => {
    const { app } = await apps.createApplication(alice, { ...base, company: 'Secrète', notes: 'Confidentiel' });
    expect(await apps.listApplications(bob)).toEqual([]);
    expect(await apps.listEvents(bob)).toEqual([]);
    expect(await apps.getHistory(bob, app.id)).toEqual([]);
    await expect(apps.updateApplication(bob, app.id, { ...base, notes: 'à moi' })).rejects.toEqual(code('NOT_FOUND'));
    await expect(apps.moveApplication(bob, app.id, 'sent')).rejects.toEqual(code('NOT_FOUND'));
    await expect(apps.followUp(bob, app.id, '')).rejects.toEqual(code('NOT_FOUND'));
    await expect(apps.archiveApplication(bob, app.id, true)).rejects.toEqual(code('NOT_FOUND'));
    await expect(apps.deleteApplication(bob, app.id)).rejects.toEqual(code('NOT_FOUND'));
    expect((await apps.listApplications(alice)).find((a) => a.id === app.id)).toMatchObject({ notes: 'Confidentiel', archived: false, status: 'todo' });
  });

  it('ne peut lier ni le CV ni la lettre d’un autre compte, même directement en base', async () => {
    const cv = await cvs.createCv(alice, {});
    const letter = await letters.saveLetter(alice, { id: null, cvId: null, company: 'A', role: 'B', tone: 'sobre', length: 'courte', body: 'Texte' });
    await expect(apps.createApplication(bob, { ...base, cvId: cv.id })).rejects.toEqual(code('NOT_FOUND'));
    await expect(apps.createApplication(bob, { ...base, letterId: letter.id })).rejects.toEqual(code('NOT_FOUND'));
    await expect(db.withUser(bob, (tx) => tx.execute(sql`insert into application (user_id, cv_id, company, role) values (${bob}, ${cv.id}, 'a', 'b')`))).rejects.toThrow();
    await expect(db.withUser(bob, (tx) => tx.execute(sql`insert into application (user_id, company, role) values (${alice}, 'a', 'b')`))).rejects.toThrow();
  });

  it('supprimer un CV ou une lettre garde la candidature, sans lien', async () => {
    const cv = await cvs.createCv(alice, {});
    const { app } = await apps.createApplication(alice, { ...base, company: 'Lien', cvId: cv.id });
    await cvs.deleteCv(alice, cv.id);
    expect((await apps.listApplications(alice)).find((a) => a.id === app.id)).toMatchObject({ company: 'Lien', cvId: null });
  });

  it('le nombre de candidatures est limité', async () => {
    await db.withUser(bob, async (tx) => {
      await tx.execute(sql`delete from application where user_id = ${bob}`);
      await tx.execute(sql`insert into application (user_id, company, role) select ${bob}, 'x' || n, 'r' from generate_series(1, 500) n`);
    });
    await expect(apps.createApplication(bob, base)).rejects.toEqual(code('LIMIT'));
  });
});

describe('export des données', () => {
  it('contient les candidatures et leur historique, et seulement les siens', async () => {
    const mine = await account.exportData(alice) as unknown as { applications: { company: string }[]; applicationHistory: unknown[] };
    expect(mine.applications.length).toBeGreaterThan(3);
    expect(mine.applications.map((a) => a.company)).toContain('Secrète');
    expect(mine.applicationHistory.length).toBeGreaterThan(3);
    const theirs = await account.exportData(bob) as unknown as { applications: { company: string }[] };
    expect(theirs.applications.map((a) => a.company)).not.toContain('Secrète');
  });
});
