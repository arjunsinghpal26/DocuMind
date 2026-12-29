// Creates the LangChain chat model that the person chose in Settings.
// To add another provider, install its LangChain package and add it here.
import { ChatGoogleGenerativeAI } from '@langchain/google-genai';
import { ChatOllama } from '@langchain/ollama';

const cleanUrl = (settings) => settings.ollamaUrl.trim().replace(/\/+$/, '');

const PROVIDERS = {
  ollama: {
    isReady: (s) => Boolean(s.ollamaUrl && s.ollamaModel),
    label: (s) => `${s.ollamaModel} on this computer`,
    create: (s) =>
      new ChatOllama({
        baseUrl: cleanUrl(s),
        model: s.ollamaModel,
        numCtx: 8192, // the default (4096 tokens) can silently cut off long prompts
        maxRetries: 0,
      }),
  },
  gemini: {
    isReady: (s) => Boolean(s.geminiKey),
    label: (s) => s.geminiModel,
    create: (s) => new ChatGoogleGenerativeAI({ apiKey: s.geminiKey, model: s.geminiModel, maxRetries: 1 }),
  },
};

const providerFor = (settings) => PROVIDERS[settings.provider] ?? PROVIDERS.ollama;

export const isModelReady = (settings) => providerFor(settings).isReady(settings);
export const modelLabel = (settings) => providerFor(settings).label(settings);
export const createModel = (settings) => providerFor(settings).create(settings);

/** Names of the models installed in Ollama on this computer. */
export async function listOllamaModels(settings) {
  try {
    const response = await fetch(`${cleanUrl(settings)}/api/tags`);
    if (!response.ok) throw new Error();
    return ((await response.json()).models ?? []).map((m) => m.name);
  } catch {
    throw new Error(OLLAMA_UNREACHABLE);
  }
}

const OLLAMA_UNREACHABLE =
  'Could not reach Ollama. Check that it is running on this computer and that it allows this website (see Settings).';

/** Turn a technical error into a sentence that tells the person what to do. */
export function explainModelError(error, settings) {
  const status = error.status ?? error.status_code;
  const text = error.message ?? '';
  const offline = error instanceof TypeError || /failed to fetch|networkerror|load failed/i.test(text);

  if (settings.provider === 'ollama') {
    if (offline || status === 403) return OLLAMA_UNREACHABLE;
    if (status === 404 || /not found/i.test(text))
      return `Ollama does not have this model yet. Run "ollama pull ${settings.ollamaModel}" in a terminal.`;
    return `Ollama could not answer. ${text}`;
  }
  if (status === 401 || status === 403 || /api key/i.test(text)) return 'Gemini did not accept your API key. Check it in Settings.';
  if (status === 429) return 'You reached the Gemini usage limit for this key. Wait a minute and try again.';
  if (status === 404) return 'This Gemini model is not available for your key. Choose another one in Settings.';
  if (status >= 500) return 'Gemini is busy right now. Try again in a moment.';
  if (offline) return 'Could not reach Gemini. Check your internet connection.';
  return `Gemini could not answer. ${text}`;
}
