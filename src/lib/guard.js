import { MIN_SCORE } from '../config.js';

export const bestScore = (documents) => Math.max(0, ...documents.map((d) => d.metadata.score ?? 0));

/** Guardrail: is anything we found close enough to the question? */
export const isRelevant = (documents) => bestScore(documents) >= MIN_SCORE;

/**
 * "Summarise this PDF" matches no single passage, so search fails on it.
 * We spot these questions and send passages from the whole document instead.
 */
export const isOverviewQuestion = (question) =>
  /\b(summar(y|i[sz]e)|overview|tl;?dr|(key|main) (points?|ideas?|topics?|takeaways?)|(document|pdf|file|report|paper) (is )?about)\b/i.test(question);
