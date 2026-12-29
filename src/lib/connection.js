// Checks that the chosen AI provider answers. It does not generate any text, so it costs nothing.
import { explainModelError, listOllamaModels } from './models.js';

/** Returns { models } or throws an Error with a message for the person. */
export async function testConnection(settings) {
  if (settings.provider === 'ollama') {
    const models = await listOllamaModels(settings);
    if (!models.length)
      throw new Error('Ollama is running, but no model is installed. Run "ollama pull llama3.2:3b" in a terminal.');
    return { models };
  }

  if (!settings.geminiKey) throw new Error('Add your Gemini API key first.');
  let response;
  try {
    response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${settings.geminiModel}`, {
      headers: { 'x-goog-api-key': settings.geminiKey },
    });
  } catch (error) {
    throw new Error(explainModelError(error, settings));
  }
  if (response.ok) return { models: [settings.geminiModel] };
  const detail = await response.json().catch(() => null);
  const error = Object.assign(new Error(detail?.error?.message ?? ''), { status: response.status });
  throw new Error(explainModelError(error, settings));
}
