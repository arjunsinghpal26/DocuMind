// The whole RAG pipeline in one place: rewrite -> retrieve -> check -> answer.
import { AIMessage, HumanMessage } from '@langchain/core/messages';
import { StringOutputParser } from '@langchain/core/output_parsers';
import { HISTORY_MESSAGES } from '../config.js';
import { bestScore, isOverviewQuestion, isRelevant } from './guard.js';
import { createModel, explainModelError, isModelReady, modelLabel } from './models.js';
import { answerPrompt, formatPassages, questionsSchema, rewritePrompt, suggestPrompt } from './prompts.js';
import { HybridRetriever } from './vectorStore.js';

export const NOT_FOUND =
  'I could not find this in the selected documents. Try different words, or check that the right documents are ticked.';

const toSource = (doc) => ({ text: doc.pageContent, ...doc.metadata });
const toMessage = (m) => (m.role === 'user' ? new HumanMessage(m.text) : new AIMessage(m.text));

/**
 * Yields updates while it works:
 *   { status }   what is happening now
 *   { sources }  the passages that were found
 *   { trace }    details for the "How this was found" panel
 *   { text }     the next piece of the answer
 */
export async function* answerQuestion({ question, history, store, selection, settings, signal }) {
  const started = performance.now();
  const model = isModelReady(settings) ? createModel(settings) : null;
  const recent = history.filter((m) => m.text && !m.error).slice(-HISTORY_MESSAGES).map(toMessage);
  const trace = { searched: selection.passages, query: question, mode: 'hybrid' };

  try {
    // 1. Follow-ups like "what about interns?" are rewritten as full questions first
    if (model && recent.length) {
      yield { status: 'Reading your follow-up' };
      const rewriteChain = rewritePrompt.pipe(model).pipe(new StringOutputParser());
      trace.query = (await rewriteChain.invoke({ history: recent, question }, { signal })).trim() || question;
    }
  } catch (error) {
    signal?.throwIfAborted();
    throw new Error(explainModelError(error, settings));
  }

  // 2. Retrieve passages
  yield { status: 'Searching your documents' };
  const overview = isOverviewQuestion(trace.query);
  if (overview) trace.mode = 'overview';
  const documents = overview
    ? await store.sample(selection.documentIds, 14)
    : await new HybridRetriever({ store, documentIds: selection.documentIds }).invoke(trace.query);
  signal?.throwIfAborted();
  trace.best = overview ? null : bestScore(documents);
  trace.searchMs = Math.round(performance.now() - started);

  // 3. Guardrail: stop if nothing is close enough. The AI is not asked, so it cannot make anything up.
  if (!documents.length || (!overview && !isRelevant(documents))) {
    yield { trace: { ...trace, stopped: true }, text: NOT_FOUND };
    return;
  }
  yield { sources: documents.map(toSource), trace };
  if (!model) return; // no AI connected: the passages themselves are the result

  // 4. Write the answer
  yield { status: 'Writing the answer' };
  try {
    const answerChain = answerPrompt.pipe(model).pipe(new StringOutputParser());
    const stream = await answerChain.stream({ history: recent, context: formatPassages(documents), question }, { signal });
    for await (const text of stream) yield { text };
  } catch (error) {
    signal?.throwIfAborted();
    throw new Error(explainModelError(error, settings));
  }
  yield { trace: { ...trace, model: modelLabel(settings), totalMs: Math.round(performance.now() - started) } };
}

/** Ask for data in a fixed shape instead of free text. */
export async function suggestQuestions({ store, selection, settings }) {
  const documents = await store.sample(selection.documentIds, 6);
  let reply;
  try {
    const model = createModel(settings).withStructuredOutput(questionsSchema, { name: 'questions' });
    reply = await suggestPrompt.pipe(model).invoke({ context: formatPassages(documents) });
  } catch (error) {
    throw new Error(explainModelError(error, settings));
  }
  const questions = (reply?.questions ?? []).filter((q) => typeof q === 'string' && q.trim()).slice(0, 3);
  if (!questions.length) throw new Error('The model did not return usable questions. Try again.');
  return questions;
}
