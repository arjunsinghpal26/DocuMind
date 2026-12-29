import { Embeddings } from '@langchain/core/embeddings';

const BATCH = 8;
let worker = null;
let nextId = 0;
const waiting = new Map();
let onModelProgress = () => {};

function getWorker() {
  if (worker) return worker;
  worker = new Worker(new URL('./embed.worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data }) => {
    if (data.type === 'model-progress') return onModelProgress(data.value);
    if (data.type === 'model-ready') return onModelProgress(null);
    const job = waiting.get(data.id);
    if (!job) return;
    waiting.delete(data.id);
    if (data.type === 'result') job.resolve(data.vectors);
    else {
      onModelProgress(null);
      job.reject(new Error(`The search model could not run. Check your connection and try again. (${data.message})`));
    }
  };
  worker.onerror = () => {
    worker = null;
    onModelProgress(null);
    for (const { reject } of waiting.values())
      reject(new Error('The search model stopped working. Refresh the page and try again.'));
    waiting.clear();
  };
  return worker;
}

/** `callback` gets 0..1 while the model downloads, then null. */
export const watchModel = (callback) => {
  onModelProgress = callback;
};

const embedBatch = (texts) =>
  new Promise((resolve, reject) => {
    const id = nextId++;
    waiting.set(id, { resolve, reject });
    getWorker().postMessage({ id, texts });
  });

/**
 * A LangChain Embeddings class that runs in the browser.
 * To switch to OllamaEmbeddings or Gemini embeddings later, replace this class only
 * (and change the vector size in schema.sql).
 */
export class BrowserEmbeddings extends Embeddings {
  constructor({ onProgress = () => {} } = {}) {
    super({});
    this.onProgress = onProgress;
  }

  async embedDocuments(texts) {
    const vectors = [];
    for (let i = 0; i < texts.length; i += BATCH) {
      vectors.push(...(await embedBatch(texts.slice(i, i + BATCH))));
      this.onProgress(vectors.length / texts.length);
    }
    return vectors;
  }

  async embedQuery(text) {
    return (await embedBatch([text]))[0];
  }
}
