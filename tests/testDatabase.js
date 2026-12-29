// A real Postgres with pgvector that runs inside Node, so tests use the same schema.sql as Supabase.
import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { vector } from '@electric-sql/pglite-pgvector';

export async function createTestDatabase() {
  const db = await PGlite.create({ extensions: { vector } });
  // The parts that Supabase already gives you:
  await db.exec(`
    create role anon; create role authenticated;
    create schema auth;
    create function auth.uid() returns uuid language sql stable
      as $$ select nullif(current_setting('request.user', true), '')::uuid $$;
    create schema extensions;
    grant usage on schema auth, extensions, public to anon, authenticated;
  `);
  await db.exec(await readFile(new URL('../supabase/schema.sql', import.meta.url), 'utf8'));
  return db;
}

/** Run queries the way Supabase does for a signed-in user. */
export const asUser = (db, userId, work) =>
  db.transaction(async (tx) => {
    await tx.query(`select set_config('request.user', $1, true)`, [userId]);
    await tx.exec('set local role authenticated');
    return work(tx);
  });

/** Acts like the Supabase client, but talks to the test database. */
export function fakeSupabase(db, userId) {
  const run = async (work) => {
    try {
      return { data: await asUser(db, userId, work), error: null };
    } catch (error) {
      return { data: null, error };
    }
  };
  return {
    from: () => ({
      insert: (rows) =>
        run(async (tx) => {
          for (const r of rows)
            await tx.query('insert into passages (document_id, content, metadata, embedding) values ($1, $2, $3, $4)', [
              r.document_id, r.content, r.metadata, r.embedding,
            ]);
        }),
      delete: () => ({
        eq: (_, id) => run((tx) => tx.query('delete from passages where document_id = $1', [id])),
      }),
    }),
    rpc: (name, args) =>
      run(async (tx) => {
        const keys = Object.keys(args);
        const list = keys.map((key, i) => `${key} => $${i + 1}`).join(', ');
        return (await tx.query(`select * from ${name}(${list})`, Object.values(args))).rows;
      }),
  };
}
