/* Enregistrement des CV et isolement entre comptes, contre la base de test. */
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demoCv } from '../../src/features/demo/data';

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.APP_URL = 'http://localhost:3000';
process.env.EMAIL_TRANSPORT = 'outbox';

const run = Date.now().toString(36);
const alice = `alice-cv-${run}`;
const bob = `bob-cv-${run}`;

let store: typeof import('@/features/cv/store');
let db: typeof import('@/server/db/client');

beforeAll(async () => {
  store = await import('@/features/cv/store');
  db = await import('@/server/db/client');
  for (const id of [alice, bob])
    await db.getPool().query('insert into "user" (id, name, email) values ($1, $1, $2)', [id, `${id}@test.local`]);
});

afterAll(async () => {
  await db.getPool().query('delete from "user" where id in ($1, $2)', [alice, bob]);
  await db.getPool().end();
});

const create = (user: string, name = 'Mon CV') => store.createCv(user, { name, content: demoCv });
const save = (user: string, doc: { id: string; version: number }, summary: string) =>
  store.saveCv(user, { id: doc.id, version: doc.version, content: { ...demoCv, summary }, model: 'filet', accent: '#0f6b5c' });
const code = (value: string) => expect.objectContaining({ code: value });

describe('cycle de vie', () => {
  it('crée, enregistre, renomme, duplique et supprime', async () => {
    const doc = await create(alice, 'Premier');
    expect(doc).toMatchObject({ name: 'Premier', model: 'colonne', version: 1, content: demoCv });
    expect((await save(alice, doc, 'Nouveau résumé')).version).toBe(2);
    expect(await store.getCv(alice, doc.id)).toMatchObject({ model: 'filet', accent: '#0f6b5c', content: { summary: 'Nouveau résumé' } });
    expect((await store.renameCv(alice, doc.id, '  Renommé  ')).name).toBe('Renommé');
    const copy = await store.duplicateCv(alice, doc.id);
    expect(copy.name).toBe('Renommé (copie)');
    expect(copy.id).not.toBe(doc.id);
    await store.deleteCv(alice, doc.id);
    await expect(store.getCv(alice, doc.id)).rejects.toEqual(code('NOT_FOUND'));
    expect((await store.getCv(alice, copy.id)).content.summary).toBe('Nouveau résumé');
    await store.deleteCv(alice, copy.id);
  });

  it('refuse d’écraser une version plus récente', async () => {
    const doc = await create(alice);
    await save(alice, doc, 'Écrit par le premier onglet');
    await expect(save(alice, doc, 'Écrit par un onglet en retard')).rejects.toEqual(code('CONFLICT'));
    expect((await store.getCv(alice, doc.id)).content.summary).toBe('Écrit par le premier onglet');
    await store.deleteCv(alice, doc.id);
  });

  it('refuse un contenu, un modèle, une couleur ou un nom invalides', async () => {
    const doc = await create(alice);
    const bad = { id: doc.id, version: 1, content: demoCv, model: 'colonne', accent: '#1f5fd6' };
    await expect(store.saveCv(alice, { ...bad, content: { name: 'seul' } })).rejects.toEqual(code('INVALID'));
    await expect(store.saveCv(alice, { ...bad, model: 'inconnu' })).rejects.toEqual(code('INVALID'));
    await expect(store.saveCv(alice, { ...bad, accent: 'red;background:url(x)' })).rejects.toEqual(code('INVALID'));
    await expect(store.renameCv(alice, doc.id, '')).rejects.toEqual(code('INVALID'));
    await expect(store.getCv(alice, "1' or '1'='1")).rejects.toEqual(code('NOT_FOUND'));
    await store.deleteCv(alice, doc.id);
  });

  it('garde les versions précédentes et permet d’y revenir sans rien perdre', async () => {
    const doc = await create(alice);
    await save(alice, doc, 'deuxième');
    /* Moins de dix minutes après : pas de nouvel instantané. */
    await save(alice, { id: doc.id, version: 2 }, 'troisième');
    const [first, ...others] = await store.listVersions(alice, doc.id);
    expect(others).toEqual([]);
    const restored = await store.restoreVersion(alice, doc.id, first!.id);
    expect(restored.content.summary).toBe(demoCv.summary);
    expect(restored.version).toBe(4);
    const after = await store.listVersions(alice, doc.id);
    expect(after).toHaveLength(2);
    expect((await store.restoreVersion(alice, doc.id, after[0]!.id)).content.summary).toBe('troisième');
    await store.deleteCv(alice, doc.id);
  });

  it('limite le nombre de CV, même avec des créations simultanées', async () => {
    const user = bob;
    for (let i = 0; i < 49; i++) await create(user, `n°${i}`);
    const results = await Promise.allSettled([create(user), create(user), create(user)]);
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    expect(await store.listCvs(user)).toHaveLength(50);
    await db.withUser(user, (tx) => tx.execute(sql`delete from cv`));
  }, 60_000);
});

describe('isolement', () => {
  it('un compte ne peut ni voir ni toucher le CV d’un autre', async () => {
    const doc = await create(alice, 'Privé');
    await save(alice, doc, 'secret');
    const [version] = await store.listVersions(alice, doc.id);
    const mine = await create(bob, 'À moi');
    const attempts = [
      store.getCv(bob, doc.id), save(bob, { id: doc.id, version: 2 }, 'vandalisme'), store.renameCv(bob, doc.id, 'volé'),
      store.duplicateCv(bob, doc.id), store.deleteCv(bob, doc.id), store.listVersions(bob, doc.id),
      store.restoreVersion(bob, doc.id, version!.id), store.restoreVersion(bob, mine.id, version!.id),
    ];
    for (const outcome of await Promise.allSettled(attempts)) expect(outcome).toMatchObject({ status: 'rejected', reason: { code: 'NOT_FOUND' } });
    expect((await store.listCvs(bob)).map((d) => d.name)).toEqual(['À moi']);
    expect(await store.exportCvs(bob)).toHaveLength(1);
    expect((await store.getCv(alice, doc.id)).content.summary).toBe('secret');
  });

  it('la base elle-même refuse, même à une requête sans filtre', async () => {
    const doc = await create(alice, 'Encore privé');
    expect((await db.getPool().query('select 1 from cv')).rows).toEqual([]);
    expect((await db.getPool().query('select 1 from cv_version')).rows).toEqual([]);
    const seen = await db.withUser(bob, (tx) => tx.execute(sql`select user_id from cv`));
    expect(seen.rows.every((r) => r.user_id === bob)).toBe(true);
    const touched = await db.withUser(bob, (tx) => tx.execute(sql`update cv set name = 'volé' where id = ${doc.id}`));
    expect(touched.rowCount).toBe(0);
    /* Ni créer un CV au nom d'un autre, ni accrocher une version à son CV. */
    await expect(db.withUser(bob, (tx) => tx.execute(sql`insert into cv (user_id, name, model, accent, content) values (${alice}, 'x', 'colonne', '#1f5fd6', '{}')`))).rejects.toThrow();
    await expect(db.withUser(bob, (tx) => tx.execute(sql`insert into cv_version (cv_id, user_id, model, accent, content) values (${doc.id}, ${bob}, 'colonne', '#1f5fd6', '{}')`))).rejects.toThrow();
  });

  it('la suppression du compte efface ses CV et leurs versions', async () => {
    await db.getPool().query('delete from "user" where id = $1', [alice]);
    expect(await db.withUser(alice, async (tx) => (await tx.execute(sql`select 1 from cv union all select 1 from cv_version`)).rows)).toEqual([]);
  });
});
