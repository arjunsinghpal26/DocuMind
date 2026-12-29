import { describe, expect, it } from 'vitest';
import { splitPages } from '../src/lib/chunk.js';
import { linkCitations } from '../src/lib/citations.js';
import { isOverviewQuestion, isRelevant } from '../src/lib/guard.js';
import { explainModelError } from '../src/lib/models.js';
import { hideRepeatedLines, joinItems } from '../src/lib/pdfText.js';

describe('splitting', () => {
  const page = Array.from({ length: 60 }, (_, i) => `Sentence number ${i} has a few words.`).join('\n');

  it('keeps positions that point to the original text', async () => {
    const docs = await splitPages(['', page]);
    expect(docs.length).toBeGreaterThan(4);
    for (const { pageContent, metadata } of docs) {
      expect(metadata.page).toBe(2);
      expect(page.slice(metadata.start, metadata.end).replace(/\s+/g, ' ').trim()).toBe(pageContent);
    }
  });
  it('covers the start and the end of the page', async () => {
    const docs = await splitPages([page]);
    expect(docs[0].metadata.start).toBe(0);
    expect(docs.at(-1).metadata.end).toBe(page.length);
  });
});

it('joins text items and remembers their positions', () => {
  const { text, ranges } = joinItems([{ str: 'Hello', hasEOL: true }, { type: 'beginMarkedContent' }, { str: 'world' }]);
  expect(text).toBe('Hello\nworld');
  expect(ranges).toEqual([{ start: 0, end: 5 }, { start: 6, end: 11 }]);
});

it('hides page footers without moving the text', () => {
  const body = ['Alpha tells the first part of a story', 'Beta goes on with the second part', 'Gamma brings it all to an end'];
  const pages = body.map((text, i) => `${text}\nPage ${i + 1}`);
  expect(hideRepeatedLines(pages)[1]).toBe(`${body[1]}\n      `);
});

it('keeps the text of invoices, where every page looks the same', () => {
  const pages = [1, 2, 3].map((n) => `Invoice ${n}\nTotal due: ${n}00 rupees`);
  expect(hideRepeatedLines(pages)).toEqual(pages);
});

it('links real citations and drops invented ones', () => {
  const { markdown, used } = linkCitations('Yes [1, 2]. No [9].', 2);
  expect(markdown).toBe('Yes[1](#source-1)[2](#source-2). No.');
  expect([...used]).toEqual([1, 2]);
});

it('checks relevance and spots whole-document questions', () => {
  expect(isRelevant([{ metadata: { score: 0.05 } }])).toBe(false);
  expect(isRelevant([])).toBe(false);
  expect(isRelevant([{ metadata: { score: 0.6 } }])).toBe(true);
  expect(isOverviewQuestion('Summarise this PDF')).toBe(true);
  expect(isOverviewQuestion('How many leave days?')).toBe(false);
});

it('explains model errors in plain words', () => {
  const ollama = { provider: 'ollama', ollamaModel: 'abc' };
  expect(explainModelError(new TypeError('Failed to fetch'), ollama)).toMatch('Could not reach Ollama');
  expect(explainModelError(new Error('model "abc" not found'), ollama)).toMatch('ollama pull abc');
  expect(explainModelError(Object.assign(new Error('x'), { status: 429 }), { provider: 'gemini' })).toMatch('usage limit');
});
