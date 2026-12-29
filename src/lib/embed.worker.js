// Runs in a Web Worker, so the page stays smooth while vectors are calculated.
import { pipeline } from '@huggingface/transformers';
import { EMBEDDING_MODEL } from '../config.js';

let modelPromise = null;

function loadModel() {
  modelPromise ??= pipeline('feature-extraction', EMBEDDING_MODEL, {
    dtype: 'q8', // the compressed version, about 23 MB
    device: 'wasm',
    progress_callback: (event) => {
      if (event.status === 'progress' && event.file?.endsWith('.onnx')) {
        self.postMessage({ type: 'model-progress', value: event.progress / 100 });
      }
    },
  }).catch((error) => {
    modelPromise = null; // let the next question try again
    throw error;
  });
  return modelPromise;
}

self.onmessage = async ({ data: { id, texts } }) => {
  try {
    const model = await loadModel();
    self.postMessage({ type: 'model-ready' });
    // normalize: true makes every vector length 1, which is what cosine similarity compares.
    const output = await model(texts, { pooling: 'mean', normalize: true });
    const size = output.dims[1];
    const vectors = texts.map((_, i) => Array.from(output.data.subarray(i * size, (i + 1) * size)));
    self.postMessage({ type: 'result', id, vectors });
  } catch (error) {
    self.postMessage({ type: 'error', id, message: error.message });
  }
};
