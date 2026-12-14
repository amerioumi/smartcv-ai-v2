/* Le passage vers l'IA avec le simulateur : accord, cache, limites et isolement. */
import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demoCv } from '../../src/features/demo/data';
import { profileOf } from '../../src/server/ai/redact';

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.APP_URL = 'http://localhost:3000';
process.env.EMAIL_TRANSPORT = 'outbox';
process.env.AI_PROVIDER = 'claude';
/* Une clé sans autorisation de dépense : le simulateur doit rester en place. */
process.env.ANTHROPIC_API_KEY = 'cle-de-test-inutilisable';
process.env.AI_ALLOW_PAID_CALLS = 'false';
process.env.AI_USER_DAILY_CALLS = '3';

const run = Date.now().toString(36);
const [alice, bob] = [`alice-ai-${run}`, `bob-ai-${run}`];
const profile = profileOf(demoCv);
const code = (value: string) => expect.objectContaining({ code: value });

let service: typeof import('@/server/ai/service');
let db: typeof import('@/server/db/client');
const agree = (user: string, granted: boolean) => db.withUser(user, (tx) => tx.execute(sql`insert into consent (user_id, kind, granted, version) values (${user}, 'ai', ${granted}, 't')`));

beforeAll(async () => {
  service = await import('@/server/ai/service');
  db = await import('@/server/db/client');
  for (const id of [alice, bob]) await db.getPool().query('insert into "user" (id, name, email) values ($1, $1, $2)', [id, `${id}@test.local`]);
});
afterAll(async () => {
  await db.getPool().query('delete from "user" where id in ($1, $2)', [alice, bob]);
  await db.getPool().end();
});

describe('assistant', () => {
  it('refuse tout envoi sans accord, et après retrait de l’accord', async () => {
    await expect(service.runTask(alice, 'improve', { profile })).rejects.toEqual(code('CONSENT'));
    await agree(alice, true);
    await agree(alice, false);
    await expect(service.runTask(alice, 'improve', { profile })).rejects.toEqual(code('CONSENT'));
  });

  it('reste en simulation tant que la dépense n’est pas autorisée, et ne refait pas la même demande', async () => {
    await agree(alice, true);
    const first = await service.runTask(alice, 'summary', { profile });
    expect(first.meta).toEqual({ simulated: true, cached: false });
    expect(first.data.suggestions[0]!.after).toContain('Designer produit');
    const again = await service.runTask(alice, 'summary', { profile });
    expect([again.meta.cached, again.data]).toEqual([true, first.data]);
    expect(await service.spent(alice)).toEqual({ calls: 1, day: 0, month: 0 });
  });

  it('s’arrête au nombre de demandes du jour', async () => {
    await service.runTask(alice, 'improve', { profile });
    await service.runTask(alice, 'correct', { profile });
    await expect(service.runTask(alice, 'questions', { profile, role: 'Designer', company: '', kind: 'rh', offer: '' })).rejects.toEqual(code('CALLS'));
  });

  it('ne montre à chacun que sa consommation', async () => {
    expect(await service.spent(bob)).toEqual({ calls: 0, day: 0, month: 0 });
    expect((await db.getDb().execute(sql`select * from ai_usage`)).rows).toEqual([]);
  });
});
