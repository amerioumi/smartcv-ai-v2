/* Rappels par e-mail : consentement, envoi unique, isolement, désabonnement signé, réserve quotidienne. */
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.APP_URL = 'http://localhost:3000';
process.env.EMAIL_TRANSPORT = 'outbox';
process.env.MAIL_DIR = `.local/mail-test-rappels-${Date.now().toString(36)}`;

const run = Date.now().toString(36);
const [alice, bob, carol] = [`alice-rap-${run}`, `bob-rap-${run}`, `carol-rap-${run}`];
const email = (id: string) => `${id}@test.local`;
const base = { company: 'Studio Lumen', role: 'Designer', status: 'sent' as const, cvId: null, letterId: null, offerUrl: '', offerText: '', contactName: 'Léa Martin', contactEmail: '', contactPhone: '', notes: 'NOTE-CONFIDENTIELLE', appliedOn: '2030-03-01', followUpOn: '2030-03-10', interviewAt: '' };
const NOW = new Date('2030-03-12T13:30:00Z');

let apps: typeof import('@/features/applications/store');
let reminders: typeof import('@/server/reminders');
let mail: typeof import('@/server/email/send');
let db: typeof import('@/server/db/client');
let schema: typeof import('@/server/db/schema');
let prefs: typeof import('@/features/account/actions');

const inbox = async (id: string) => (await mail.readOutbox(200)).filter((m) => m.to === email(id));
async function optIn(id: string, on = true) {
  await db.withUser(id, async (tx) => {
    await tx.update(schema.profile).set({ notifyFollowUp: on, notifyInterview: on }).where(eq(schema.profile.userId, id));
    if (on) await tx.insert(schema.reminderSubscriber).values({ userId: id }).onConflictDoNothing();
    else await tx.delete(schema.reminderSubscriber).where(eq(schema.reminderSubscriber.userId, id));
  });
}

beforeAll(async () => {
  apps = await import('@/features/applications/store');
  reminders = await import('@/server/reminders');
  mail = await import('@/server/email/send');
  db = await import('@/server/db/client');
  schema = await import('@/server/db/schema');
  prefs = await import('@/features/account/actions');
  void prefs;
  for (const id of [alice, bob, carol]) {
    await db.getPool().query('insert into "user" (id, name, email, email_verified) values ($1, $1, $2, true)', [id, email(id)]);
    await db.withUser(id, (tx) => tx.insert(schema.profile).values({ userId: id }));
  }
  for (const id of [alice, bob, carol]) await apps.createApplication(id, { ...base, company: `Société de ${id}` });
});
afterAll(async () => {
  await db.getPool().query('delete from "user" where id in ($1, $2, $3)', [alice, bob, carol]);
  await db.getPool().end();
});

describe('consentement', () => {
  it('un compte neuf n’a aucun rappel activé, et ne reçoit rien', async () => {
    const [row] = await db.withUser(alice, (tx) => tx.select().from(schema.profile).where(eq(schema.profile.userId, alice)));
    expect(row).toMatchObject({ notifyFollowUp: false, notifyInterview: false });
    await reminders.sendDueReminders(NOW);
    expect(await inbox(alice)).toEqual([]);
  });
});

describe('envoi', () => {
  it('envoie à la personne qui l’a demandé, à son adresse, sans notes ni recruteur, avec le désabonnement', async () => {
    await optIn(alice);
    const result = await reminders.sendDueReminders(NOW);
    expect(result.failed).toBe(0);
    const [message, ...rest] = await inbox(alice);
    expect(rest).toEqual([]);
    expect(message!.subject).toContain('Société de ' + alice);
    expect(message!.text).toContain('/candidatures?ouvrir=');
    expect(message!.text).toContain('/api/rappels/desabonnement?u=');
    expect(message!.text).not.toContain('NOTE-CONFIDENTIELLE');
    expect(message!.text).not.toContain('Léa Martin');
    expect((message as unknown as { headers?: Record<string, string> }).headers?.['List-Unsubscribe']).toContain('/api/rappels/desabonnement');
  });
  it('n’envoie rien aux autres comptes, et rien de l’un à l’autre', async () => {
    expect(await inbox(bob)).toEqual([]);
    expect(await inbox(carol)).toEqual([]);
    await optIn(bob);
    await reminders.sendDueReminders(NOW);
    const [mine] = await inbox(bob);
    expect(mine!.subject).toContain(bob);
    expect(JSON.stringify(await inbox(bob))).not.toContain(alice);
  });
  it('n’envoie chaque rappel qu’une fois, même relancé ou lancé en même temps', async () => {
    const before = (await inbox(alice)).length;
    await Promise.all([reminders.sendDueReminders(NOW), reminders.sendDueReminders(NOW), reminders.sendDueReminders(NOW)]);
    expect((await inbox(alice)).length).toBe(before);
  });
  it('une relance reprogrammée est envoyée à son échéance', async () => {
    const list = await apps.listApplications(alice);
    await apps.followUp(alice, list[0]!.id, '2030-03-12');
    const before = (await inbox(alice)).length;
    await reminders.sendDueReminders(NOW);
    expect((await inbox(alice)).length).toBe(before + 1);
  });
  it('ne dépasse pas dix rappels par jour et par personne', async () => {
    for (let i = 0; i < 14; i++) await apps.createApplication(carol, { ...base, company: `Lot ${i}` });
    await optIn(carol);
    await reminders.sendDueReminders(NOW);
    expect((await inbox(carol)).length).toBe(10);
  });
  it('un compte dont l’adresse n’est pas confirmée ne reçoit rien', async () => {
    await db.getPool().query('update "user" set email_verified = false where id = $1', [bob]);
    await apps.createApplication(bob, { ...base, company: 'Après vérification retirée', followUpOn: '2030-03-11' });
    const before = (await inbox(bob)).length;
    await reminders.sendDueReminders(NOW);
    expect((await inbox(bob)).length).toBe(before);
  });
});

describe('désabonnement', () => {
  it('le lien signé retire les rappels, date le retrait et n’agit que sur son compte', async () => {
    const token = reminders.unsubscribeToken(alice);
    expect(reminders.validUnsubscribe(alice, token)).toBe(true);
    expect(reminders.validUnsubscribe(bob, token)).toBe(false);
    expect(reminders.validUnsubscribe(alice, token.slice(0, -2) + 'xx')).toBe(false);
    expect(reminders.validUnsubscribe(alice, '')).toBe(false);
    await reminders.unsubscribe(alice);
    const [row] = await db.withUser(alice, (tx) => tx.select().from(schema.profile).where(eq(schema.profile.userId, alice)));
    expect(row).toMatchObject({ notifyFollowUp: false, notifyInterview: false });
    const consents = await db.withUser(alice, (tx) => tx.select().from(schema.consent).where(eq(schema.consent.userId, alice)));
    expect(consents.filter((c) => c.kind === 'reminders').at(-1)?.granted).toBe(false);
    const [still] = await db.withUser(bob, (tx) => tx.select().from(schema.profile).where(eq(schema.profile.userId, bob)));
    expect(still).toMatchObject({ notifyFollowUp: true });
    const before = (await inbox(alice)).length;
    await apps.createApplication(alice, { ...base, company: 'Nouvelle échéance', followUpOn: '2030-03-11' });
    await reminders.sendDueReminders(NOW);
    expect((await inbox(alice)).length).toBe(before);
  });
});
