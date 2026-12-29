// Runs supabase/schema.sql on a real Postgres with pgvector.
import { beforeAll, describe, expect, it } from 'vitest';
import { Document } from '@langchain/core/documents';
import { Embeddings } from '@langchain/core/embeddings';
import { HybridRetriever, PassageStore } from '../src/lib/vectorStore.js';
import { createTestDatabase, fakeSupabase } from './testDatabase.js';

const vec = (...start) => [...start, ...new Array(384 - start.length).fill(0)];
const VECTORS = { 'Leave policy for staff': vec(1), 'Error code E4021 means low battery': vec(0, 1), 'Parking rules': vec(0.6, 0.8) };
class TestEmbeddings extends Embeddings {
  embedDocuments = async (texts) => texts.map((t) => VECTORS[t]);
  embedQuery = async () => vec(1);
}

const [alice, bob, docId, otherDoc] = Array.from({ length: 4 }, () => crypto.randomUUID());
let db;
const storeFor = (user) => new PassageStore(new TestEmbeddings({}), { client: fakeSupabase(db, user) });
const search = (user, query, ids = [docId]) => new HybridRetriever({ store: storeFor(user), documentIds: ids }).invoke(query);

beforeAll(async () => {
  db = await createTestDatabase();
  await storeFor(alice).addDocuments(
    Object.keys(VECTORS).map((pageContent, i) => new Document({ pageContent, metadata: { docId, docName: 'a.pdf', page: i + 1 } })),
  );
}, 30000);

describe('hybrid search', () => {
  it('ranks by meaning and keeps the metadata', async () => {
    const [best] = await search(alice, 'time off');
    expect(best.pageContent).toBe('Leave policy for staff');
    expect(best.metadata).toMatchObject({ docId, docName: 'a.pdf', page: 1, vectorRank: 1, keywordRank: null });
    expect(best.metadata.score).toBeCloseTo(1);
  });
  it('finds an exact code that meaning ranks last', async () => {
    const hit = (await search(alice, 'what is E4021?')).find((d) => d.pageContent.includes('E4021'));
    expect(hit.metadata).toMatchObject({ vectorRank: 3, keywordRank: 1 });
  });
  it('survives punctuation and stop words', async () => {
    for (const query of ['', 'the', "it's & | ! :* ()", 'छुट्टी']) expect(await search(alice, query)).toHaveLength(3);
  });
  it('searches only the ticked documents', async () => {
    expect(await search(alice, 'leave', [otherDoc])).toEqual([]);
  });
  it('samples in reading order', async () => {
    const pages = async (n) => (await storeFor(alice).sample([docId], n)).map((d) => d.metadata.page);
    expect(await pages(14)).toEqual([1, 2, 3]);
    expect(await pages(2)).toHaveLength(2);
  });
});

describe('privacy', () => {
  it('hides passages from other users', async () => {
    expect(await search(bob, 'leave')).toEqual([]);
    expect(await storeFor(bob).sample([docId], 5)).toEqual([]);
  });
  it('does not let another user delete them', async () => {
    await storeFor(bob).deleteDocument(docId);
    expect(await search(alice, 'leave')).toHaveLength(3);
  });
  it('blocks writing as someone else, and visitors with no session', async () => {
    const { asUser } = await import('./testDatabase.js');
    const insert = `insert into passages (user_id, document_id, content, embedding) values ('${alice}', '${docId}', 'x', '${JSON.stringify(vec(1))}')`;
    await expect(asUser(db, bob, (tx) => tx.query(insert))).rejects.toThrow(/row-level security/);
    await expect(db.transaction(async (tx) => { await tx.exec('set local role anon'); await tx.query('select * from passages'); })).rejects.toThrow(/permission denied/);
  });
  it('lets the owner delete', async () => {
    await storeFor(alice).deleteDocument(docId);
    expect(await search(alice, 'leave')).toEqual([]);
  });
});
