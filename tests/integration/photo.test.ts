/* Photo des CV : traitement des images, stockage et isolement, contre la base de test. */
import { sql } from 'drizzle-orm';
import sharp from 'sharp';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { demoCv } from '../../src/features/demo/data';
import { MARK, portrait } from '../support/images';

process.env.DATABASE_URL = process.env.TEST_DATABASE_URL;
process.env.APP_URL = 'http://localhost:3000';
process.env.EMAIL_TRANSPORT = 'outbox';

const run = Date.now().toString(36);
const alice = `alice-ph-${run}`;
const bob = `bob-ph-${run}`;
const centre = { cx: 0.5, cy: 0.5, zoom: 1 };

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

const create = (user = alice) => store.createCv(user, { name: 'Avec photo', content: demoCv });
const code = (value: string) => expect.objectContaining({ code: value });

describe('traitement de l’image', () => {
  it('réécrit l’image en JPEG carré et retire les métadonnées', async () => {
    const doc = await create();
    const file = await portrait(2400, 3200);
    expect(file.includes(MARK)).toBe(true);
    await store.setPhoto(alice, doc.id, file, centre);
    for (const source of [false, true]) {
      const stored = await store.getPhotoImage(alice, doc.id, source);
      const meta = await sharp(stored).metadata();
      expect([meta.format, meta.exif]).toEqual(['jpeg', undefined]);
      expect(stored.includes(MARK)).toBe(false);
      expect([meta.width, meta.height]).toEqual(source ? [900, 1200] : [600, 600]);
    }
  });

  it('accepte le PNG et le WebP, et redresse une photo couchée', async () => {
    const doc = await create();
    for (const format of ['png', 'webp'] as const) await store.setPhoto(alice, doc.id, await portrait(400, 500, format), centre);
    const lying = await sharp(await portrait(600, 400)).withMetadata({ orientation: 6 }).jpeg().toBuffer();
    await store.setPhoto(alice, doc.id, lying, centre);
    const meta = await sharp(await store.getPhotoImage(alice, doc.id, true)).metadata();
    expect([meta.width, meta.height]).toEqual([400, 600]);
  });

  it('refuse les autres formats, les fichiers abîmés, trop petits ou trop lourds', async () => {
    const doc = await create();
    const refused = async (file: Buffer, reason: string) => expect(store.setPhoto(alice, doc.id, file, centre)).rejects.toEqual(code(reason));
    await refused(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="900" height="900"><script>alert(1)</script></svg>'), 'FORMAT');
    await refused(Buffer.from('GIF89a……'), 'FORMAT');
    await refused(Buffer.from('<!DOCTYPE html>'), 'FORMAT');
    await refused(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(500, 7)]), 'UNREADABLE');
    await refused((await portrait()).subarray(0, 900), 'UNREADABLE');
    await refused(await portrait(150, 900), 'TOO_SMALL');
    await refused(Buffer.alloc(8 * 1024 * 1024 + 1), 'TOO_BIG');
    /* Petit fichier, image gigantesque : arrêté avant de remplir la mémoire. */
    await refused(await sharp({ create: { width: 7000, height: 7000, channels: 3, background: '#fff' }, limitInputPixels: false }).png().toBuffer(), 'UNREADABLE');
    await expect(store.getPhotoImage(alice, doc.id)).rejects.toEqual(code('NOT_FOUND'));
  });
});

describe('cycle de vie et isolement', () => {
  it('recadre, masque, remplace et supprime sans toucher à la version du texte', async () => {
    const doc = await create();
    await store.setPhoto(alice, doc.id, await portrait(), centre);
    const before = await store.getPhotoImage(alice, doc.id);
    const zoomed = await store.updatePhoto(alice, doc.id, { crop: { cx: 0.2, cy: 0.2, zoom: 2 } });
    expect(zoomed).toMatchObject({ zoom: 2, shown: true });
    expect((await store.getPhotoImage(alice, doc.id)).equals(before)).toBe(false);
    expect(await store.updatePhoto(alice, doc.id, { shown: false })).toMatchObject({ shown: false, zoom: 2 });
    for (const crop of [{ cx: 2, cy: 0, zoom: 1 }, { cx: 0.5, cy: 0.5, zoom: 99 }, { cx: Number.NaN, cy: 0.5, zoom: 1 }])
      await expect(store.updatePhoto(alice, doc.id, { crop })).rejects.toEqual(code('INVALID'));
    await expect(store.updatePhoto(alice, doc.id, {})).rejects.toEqual(code('INVALID'));
    /* Remplacer la photo la réaffiche. */
    expect((await store.setPhoto(alice, doc.id, await portrait(500, 500), centre)).shown).toBe(true);
    expect((await store.getCv(alice, doc.id))).toMatchObject({ version: 1, photo: { shown: true } });
    await store.removePhoto(alice, doc.id);
    expect((await store.getCv(alice, doc.id)).photo).toBeNull();
    await expect(store.getPhotoImage(alice, doc.id, true)).rejects.toEqual(code('NOT_FOUND'));
  });

  it('suit la duplication, l’export des données et la suppression du CV', async () => {
    const doc = await create();
    await store.setPhoto(alice, doc.id, await portrait(), centre);
    const copy = await store.duplicateCv(alice, doc.id);
    expect(copy.photo).not.toBeNull();
    expect((await store.listCvs(alice)).find((d) => d.id === copy.id)!.photo).not.toBeNull();
    const exported = JSON.stringify(await store.exportCvs(alice));
    expect(exported).toContain((await store.getPhotoImage(alice, doc.id)).toString('base64').slice(0, 200));
    await store.deleteCv(alice, doc.id);
    /* La copie garde sa propre photo ; celle du CV supprimé n'existe plus nulle part. */
    expect((await store.getPhotoImage(alice, copy.id)).length).toBeGreaterThan(1000);
    const rows = await db.withUser(alice, (tx) => tx.execute(sql`select count(*)::int as n from cv_photo where cv_id = ${doc.id}`));
    expect(rows.rows[0]).toEqual({ n: 0 });
    await store.deleteCv(alice, copy.id);
  });

  it('reste invisible et intouchable pour un autre compte, même en base', async () => {
    const doc = await create();
    await store.setPhoto(alice, doc.id, await portrait(), centre);
    const image = await portrait();
    await expect(store.getPhotoImage(bob, doc.id)).rejects.toEqual(code('NOT_FOUND'));
    await expect(store.getPhotoImage(bob, doc.id, true)).rejects.toEqual(code('NOT_FOUND'));
    await expect(store.setPhoto(bob, doc.id, image, centre)).rejects.toEqual(code('NOT_FOUND'));
    await expect(store.updatePhoto(bob, doc.id, { shown: false })).rejects.toEqual(code('NOT_FOUND'));
    await expect(store.removePhoto(bob, doc.id)).rejects.toEqual(code('NOT_FOUND'));
    /* La base refuse d'elle-même : lecture vide, rattachement à un CV d'autrui interdit. */
    const seen = await db.withUser(bob, (tx) => tx.execute(sql`select count(*)::int as n from cv_photo`));
    expect(seen.rows[0]).toEqual({ n: 0 });
    const bare = await db.getPool().query('select count(*)::int as n from cv_photo');
    expect(bare.rows[0]).toEqual({ n: 0 });
    const free = await create(alice);
    await expect(db.withUser(bob, (tx) => tx.execute(sql`insert into cv_photo (cv_id, user_id, source, image, cx, cy, zoom) values (${free.id}, ${bob}, ''::bytea, ''::bytea, 0.5, 0.5, 1)`))).rejects.toThrow();
    expect((await store.getCv(alice, doc.id)).photo?.shown).toBe(true);
  });
});
