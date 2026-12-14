/* Historique des analyses : isolement entre comptes, limite, termes écartés et suppression en cascade. */
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demoCv } from '../../src/features/demo/data';
import { buildReport, cvParts } from '../../src/features/ats/report';
import type { Extraction } from '../../src/features/import/types';
import { parseCv } from '../../src/features/import/parse';

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.APP_URL = 'http://localhost:3000';
process.env.EMAIL_TRANSPORT = 'outbox';

const run = Date.now().toString(36);
const alice = `alice-an-${run}`;
const bob = `bob-an-${run}`;

let store: typeof import('@/features/ats/store');
let cvs: typeof import('@/features/cv/store');
let db: typeof import('@/server/db/client');

beforeAll(async () => {
  store = await import('@/features/ats/store');
  cvs = await import('@/features/cv/store');
  db = await import('@/server/db/client');
  for (const id of [alice, bob])
    await db.getPool().query('insert into "user" (id, name, email) values ($1, $1, $2)', [id, `${id}@test.local`]);
});

afterAll(async () => {
  await db.getPool().query('delete from "user" where id in ($1, $2)', [alice, bob]);
  await db.getPool().end();
});

const OFFER = 'Nous recherchons un designer produit maîtrisant Figma, la recherche utilisateur, Jira et Kubernetes. Figma et Jira au quotidien.';
const file: Extraction = { kind: 'pdf', pages: 1, lines: [{ text: demoCv.name }, { text: demoCv.email }], margins: [], tables: 0, textboxes: 0, images: 0, columns: false };
const result = () => ({ ...buildReport({ file, cv: demoCv, headings: parseCv(file.lines).headings }, OFFER), parts: cvParts(demoCv) });
const save = (user: string, label = 'Analyse', cvId: string | null = null) => store.saveAnalysis(user, { cvId, label, offer: OFFER, result: result() });
const code = (value: string) => expect.objectContaining({ code: value });

describe('historique des analyses', () => {
  it('n’est visible et modifiable que par son compte', async () => {
    const mine = await save(alice);
    expect(await store.listAnalyses(bob)).toEqual([]);
    await expect(store.getAnalysis(bob, mine.id)).rejects.toEqual(code('NOT_FOUND'));
    await expect(store.ignoreTerms(bob, mine.id, [])).rejects.toEqual(code('NOT_FOUND'));
    await expect(store.deleteAnalysis(bob, mine.id)).rejects.toEqual(code('NOT_FOUND'));
    await expect(store.getAnalysis(alice, 'pas-un-identifiant')).rejects.toEqual(code('NOT_FOUND'));
    expect((await store.getAnalysis(alice, mine.id)).id).toBe(mine.id);
    /* Sans compte désigné, la base ne rend aucune ligne. */
    const blind = await db.getDb().execute(sql`select id from analysis`);
    expect(blind.rows).toEqual([]);
    await expect(db.withUser(bob, (tx) => tx.execute(sql`insert into analysis (user_id, label, result, technical, content) values (${alice}, 'x', '{}'::jsonb, 0, 0)`))).rejects.toThrow();
  });

  it('refuse de rattacher une analyse au CV d’un autre compte', async () => {
    const theirs = await cvs.createCv(bob, { name: 'CV de Bob', content: demoCv });
    await expect(save(alice, 'x', theirs.id)).rejects.toThrow();
  });

  it('recalcule l’adéquation sans les termes écartés', async () => {
    const before = await save(alice);
    const missing = before.result.match!.terms.find((t) => !t.found.length)!;
    const after = await store.ignoreTerms(alice, before.id, [missing.term]);
    expect(after.match!).toBeGreaterThan(before.match!);
    expect([after.technical, after.content]).toEqual([before.technical, before.content]);
    expect((await store.getAnalysis(alice, before.id)).result.match!.terms.find((t) => t.term === missing.term)!.ignored).toBe(true);
    await expect(store.ignoreTerms(alice, before.id, 'tout')).rejects.toEqual(code('INVALID'));
  });

  it('ne garde que les analyses les plus récentes', async () => {
    for (let i = 0; i < store.HISTORY + 2; i++) await save(alice, `n° ${i}`);
    const list = await store.listAnalyses(alice);
    expect(list).toHaveLength(store.HISTORY);
    expect(list[0]!.label).toBe(`n° ${store.HISTORY + 1}`);
    expect(list.map((a) => a.label)).not.toContain('n° 0');
  });

  it('disparaît avec le CV analysé, et à la demande', async () => {
    const doc = await cvs.createCv(alice, { name: 'À supprimer', content: demoCv });
    const linked = await save(alice, doc.name, doc.id);
    const loose = await save(alice);
    await cvs.deleteCv(alice, doc.id);
    await expect(store.getAnalysis(alice, linked.id)).rejects.toEqual(code('NOT_FOUND'));
    await store.deleteAnalysis(alice, loose.id);
    await expect(store.getAnalysis(alice, loose.id)).rejects.toEqual(code('NOT_FOUND'));
  });
});
