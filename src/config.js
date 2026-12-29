// Every number you may want to tune lives here.
// After changing one, run `npm run eval` to see if search got better or worse.

export const EMBEDDING_MODEL = 'Xenova/all-MiniLM-L6-v2'; // 384 numbers per passage (must match schema.sql)

export const CHUNK_SIZE = 500; // characters
export const CHUNK_OVERLAP = 100; // characters repeated between neighbours

export const TOP_K = 6; // passages sent to the AI for each question
export const KEYWORD_WEIGHT = 0.5; // meaning counts twice as much as exact words
// Best meaning score below this = "not in your documents". Kept low on purpose: blocking a good
// question is worse than letting an odd one through, because the prompt also refuses to guess.
export const MIN_SCORE = 0.18;
export const HISTORY_MESSAGES = 6; // how much of the chat the AI remembers

export const GEMINI_MODELS = [
  { id: 'gemini-3.5-flash-lite', label: 'Gemini 3.5 Flash-Lite (fastest)' },
  { id: 'gemini-3.8-flash', label: 'Gemini 3.8 Flash (better answers)' },
];

export const DEFAULT_SETTINGS = {
  provider: 'ollama', // 'ollama' or 'gemini'
  geminiKey: '',
  geminiModel: 'gemini-3.5-flash-lite',
  ollamaUrl: 'http://localhost:11434',
  ollamaModel: '', // empty until the person connects Ollama in Settings
};
