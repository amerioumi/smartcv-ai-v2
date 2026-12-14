/* Lettres et entretiens : chacun chez soi, et dans l'export de ses données. */
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.APP_URL = 'http://localhost:3000';
process.env.EMAIL_TRANSPORT = 'outbox';

const run = Date.now().toString(36);
const [alice, bob] = [`alice-doc-${run}`, `bob-doc-${run}`];
const code = (value: string) => expect.objectContaining({ code: value });
const letter = { id: null, cvId: null, company: 'Studio Lumen', role: 'Designer', tone: 'sobre' as const, length: 'courte' as const, body: 'Madame, Monsieur,' };

let letters: typeof import('@/features/letters/store');
let interviews: typeof import('@/features/interview/store');
let account: typeof import('@/features/account/data');
let cvs: typeof import('@/features/cv/store');
let db: typeof import('@/server/db/client');

beforeAll(async () => {
  letters = await import('@/features/letters/store');
  interviews = await import('@/features/interview/store');
  account = await import('@/features/account/data');
  cvs = await import('@/features/cv/store');
  db = await import('@/server/db/client');
  for (const id of [alice, bob]) await db.getPool().query('insert into "user" (id, name, email) values ($1, $1, $2)', [id, `${id}@test.local`]);
});
afterAll(async () => {
  await db.getPool().query('delete from "user" where id in ($1, $2)', [alice, bob]);
  await db.getPool().end();
});

describe('isolement', () => {
  it('une lettre n’est ni lue, ni modifiée, ni supprimée par un autre compte', async () => {
    const saved = await letters.saveLetter(alice, letter);
    await expect(letters.getLetter(bob, saved.id)).rejects.toEqual(code('NOT_FOUND'));
    await expect(letters.saveLetter(bob, { ...letter, id: saved.id, body: 'à moi' })).rejects.toEqual(code('NOT_FOUND'));
    await expect(letters.deleteLetter(bob, saved.id)).rejects.toEqual(code('NOT_FOUND'));
    expect(await letters.listLetters(bob)).toEqual([]);
    expect((await letters.getLetter(alice, saved.id)).body).toBe(letter.body);
  });

  it('une lettre ne peut pas citer le CV d’un autre', async () => {
    const cv = await cvs.createCv(alice, {});
    await expect(letters.saveLetter(bob, { ...letter, cvId: cv.id })).rejects.toEqual(code('NOT_FOUND'));
    await expect(db.withUser(bob, (tx) => tx.execute(sql`insert into letter (user_id, cv_id, company, role, tone, length, body) values (${bob}, ${cv.id}, 'a', 'b', 'sobre', 'courte', 'c')`))).rejects.toThrow();
  });

  it('un entretien reste à son compte', async () => {
    const saved = await interviews.createInterview(alice, { role: 'Designer', company: '', kind: 'rh', offer: '', questions: ['Présentez-vous.'] });
    await expect(interviews.getInterview(bob, saved.id)).rejects.toEqual(code('NOT_FOUND'));
    await expect(interviews.updateInterview(bob, saved.id, () => ({ report: null }))).rejects.toEqual(code('NOT_FOUND'));
    await expect(interviews.deleteInterview(bob, saved.id)).rejects.toEqual(code('NOT_FOUND'));
    expect(await interviews.listInterviews(bob)).toEqual([]);
  });

  it('refuse les lettres vides ou démesurées', async () => {
    await expect(letters.saveLetter(alice, { ...letter, body: '  ' })).rejects.toEqual(code('INVALID'));
    await expect(letters.saveLetter(alice, { ...letter, body: 'a'.repeat(9000) })).rejects.toEqual(code('INVALID'));
  });
});

describe('export des données', () => {
  it('contient les lettres et les entretiens du compte, et eux seuls', async () => {
    await db.withUser(alice, (tx) => tx.execute(sql`insert into profile (user_id, first_name, last_name) values (${alice}, 'Alice', 'Test') on conflict (user_id) do nothing`));
    const mine = await account.exportData(alice);
    expect(mine.letters.map((l) => l.company)).toEqual(['Studio Lumen']);
    expect(mine.interviews.map((i) => i.turns[0]!.question)).toEqual(['Présentez-vous.']);
    expect(mine.aiRequests).toEqual([]);
  });
});
