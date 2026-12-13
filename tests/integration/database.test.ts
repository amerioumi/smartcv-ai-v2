import pg from 'pg';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

const connect = async (connectionString: string | undefined) => {
  const client = new pg.Client({ connectionString });
  await client.connect();
  return client;
};

describe('droits dans la base', () => {
  let owner: pg.Client;
  let app: pg.Client;

  beforeAll(async () => {
    owner = await connect(process.env.TEST_DATABASE_ADMIN_URL);
    app = await connect(process.env.TEST_DATABASE_URL);
    await owner.query('drop table if exists droits_essai');
    await owner.query('create table droits_essai (id int primary key)');
  });

  afterAll(async () => {
    await owner?.query('drop table if exists droits_essai');
    await Promise.all([owner?.end(), app?.end()]);
  });

  it('connecte l’application avec un rôle sans privilège', async () => {
    const { rows } = await app.query('select current_user as name, rolsuper, rolbypassrls, rolcreatedb, rolcreaterole from pg_roles where rolname = current_user');
    expect(rows[0]).toEqual({ name: 'smartcv_app', rolsuper: false, rolbypassrls: false, rolcreatedb: false, rolcreaterole: false });
  });

  it('permet à l’application de lire et d’écrire les données', async () => {
    await app.query('insert into droits_essai values (1)');
    expect((await app.query('select id from droits_essai')).rows).toEqual([{ id: 1 }]);
  });

  it('interdit à l’application de modifier le schéma', async () => {
    await expect(app.query('create table intrus (id int)')).rejects.toThrow(/permission denied/);
    await expect(app.query('drop table droits_essai')).rejects.toThrow(/must be owner/);
  });
});
