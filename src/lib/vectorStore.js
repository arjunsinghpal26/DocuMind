// Connects LangChain to our Supabase pgvector table.
import { Document } from '@langchain/core/documents';
import { BaseRetriever } from '@langchain/core/retrievers';
import { VectorStore } from '@langchain/core/vectorstores';
import { KEYWORD_WEIGHT, TOP_K } from '../config.js';

const BATCH = 100;

function check({ data, error }) {
  if (!error) return data;
  if (['42P01', '42883', 'PGRST202', 'PGRST205'].includes(error.code))
    throw new Error('The database is not set up yet. Run supabase/schema.sql in the Supabase SQL Editor.');
  throw new Error(`The database returned an error. ${error.message}`);
}

const toDocument = (row) =>
  new Document({
    pageContent: row.content,
    metadata: {
      ...row.metadata,
      docId: row.document_id,
      score: row.score ?? null,
      vectorRank: row.vector_rank ?? null,
      keywordRank: row.keyword_rank ?? null,
    },
  });

/** Stores passages and finds them again. `filter` is a list of document ids. */
export class PassageStore extends VectorStore {
  constructor(embeddings, { client }) {
    super(embeddings, {});
    this.client = client;
  }

  _vectorstoreType() {
    return 'documind-supabase';
  }

  async addDocuments(documents) {
    const vectors = await this.embeddings.embedDocuments(documents.map((d) => d.pageContent));
    return this.addVectors(vectors, documents);
  }

  async addVectors(vectors, documents) {
    const rows = documents.map(({ pageContent, metadata: { docId, ...metadata } }, i) => ({
      document_id: docId,
      content: pageContent,
      metadata,
      embedding: JSON.stringify(vectors[i]),
    }));
    for (let i = 0; i < rows.length; i += BATCH)
      check(await this.client.from('passages').insert(rows.slice(i, i + BATCH)));
  }

  async search(text, vector, k, documentIds, keywordWeight) {
    const rows = check(
      await this.client.rpc('hybrid_search', {
        query_text: text,
        query_embedding: JSON.stringify(vector),
        document_ids: documentIds,
        match_count: k,
        keyword_weight: keywordWeight,
      }),
    );
    return rows.map(toDocument);
  }

  /** Plain vector search, which LangChain expects every store to have. */
  async similaritySearchVectorWithScore(vector, k, documentIds) {
    const documents = await this.search('', vector, k, documentIds, 0);
    return documents.map((doc) => [doc, doc.metadata.score]);
  }

  /** Evenly spaced passages, for questions about the whole document. */
  async sample(documentIds, size) {
    return check(await this.client.rpc('sample_passages', { document_ids: documentIds, sample_size: size })).map(toDocument);
  }

  async deleteDocument(documentId) {
    check(await this.client.from('passages').delete().eq('document_id', documentId));
  }
}

/** A LangChain retriever: text in, passages out. */
export class HybridRetriever extends BaseRetriever {
  lc_namespace = ['documind', 'retrievers'];

  constructor({ store, documentIds, k = TOP_K }) {
    super({});
    this.store = store;
    this.documentIds = documentIds;
    this.k = k;
  }

  async _getRelevantDocuments(query) {
    const vector = await this.store.embeddings.embedQuery(query);
    return this.store.search(query, vector, this.k, this.documentIds, KEYWORD_WEIGHT);
  }
}
