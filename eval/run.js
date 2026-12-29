// Measures retrieval quality on the sample PDF. Run it with: npm run eval
// A question counts only if the passage holds the answer text itself, not just the right page.
// It uses the app's own splitter, retriever and schema.sql, on a Postgres that runs inside Node.
import { readFile } from 'node:fs/promises';
import { Embeddings } from '@langchain/core/embeddings';
import { env, pipeline } from '@huggingface/transformers';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { EMBEDDING_MODEL, MIN_SCORE, TOP_K } from '../src/config.js';
import { splitPages } from '../src/lib/chunk.js';
import { bestScore, isRelevant } from '../src/lib/guard.js';
import { extractPages, hideRepeatedLines } from '../src/lib/pdfText.js';
import { HybridRetriever, PassageStore } from '../src/lib/vectorStore.js';
import { createTestDatabase, fakeSupabase } from '../tests/testDatabase.js';

if (process.env.MODEL_DIR) env.localModelPath = process.env.MODEL_DIR; // optional: use an offline copy

const model = await pipeline('feature-extraction', EMBEDDING_MODEL, { dtype: 'q8' });
class NodeEmbeddings extends Embeddings {
  embedQuery = async (text) => Array.from((await model([text], { pooling: 'mean', normalize: true })).data);
  async embedDocuments(texts) {
    const vectors = [];
    for (const text of texts) vectors.push(await this.embedQuery(text));
    return vectors;
  }
}

const read = (path) => readFile(new URL(path, import.meta.url));
const questions = JSON.parse(await read('./questions.json'));
const pdf = await getDocument({ data: new Uint8Array(await read('../public/sample-handbook.pdf')), verbosity: 0 }).promise;
const passages = await splitPages(hideRepeatedLines(await extractPages(pdf)));

const docId = crypto.randomUUID();
for (const passage of passages) Object.assign(passage.metadata, { docId, docName: 'handbook' });
const client = fakeSupabase(await createTestDatabase(), crypto.randomUUID());
const store = new PassageStore(new NodeEmbeddings({}), { client });
await store.addDocuments(passages);
const retriever = new HybridRetriever({ store, documentIds: [docId] });

let first = 0;
let inTop = 0;
let passed = 0; // answerable questions that get past the relevance check
let refused = 0; // off-topic questions that are correctly stopped
const answerable = questions.filter((q) => q.answer).length;
const offTopic = questions.length - answerable;

for (const { question, answer } of questions) {
  const found = await retriever.invoke(question);
  const relevant = isRelevant(found);
  let result;
  if (answer) {
    const rank = found.findIndex((d) => d.pageContent.includes(answer)) + 1;
    if (rank === 1) first++;
    if (rank) inTop++;
    if (relevant) passed++;
    result = `${rank ? `rank ${rank}` : 'MISSED'}${relevant ? '' : ', BLOCKED'}`;
  } else {
    if (!relevant) refused++;
    result = relevant ? 'NOT STOPPED' : 'stopped';
  }
  console.log(`${bestScore(found).toFixed(2)}  ${result.padEnd(18)} ${question}`);
}

console.log(`
${passages.length} passages, minimum score ${MIN_SCORE}
Answer in first passage:      ${first}/${answerable}
Answer in top ${TOP_K} passages:   ${inTop}/${answerable}
Passed the relevance check:   ${passed}/${answerable}
Off-topic questions stopped:  ${refused}/${offTopic}`);
process.exit(0);
