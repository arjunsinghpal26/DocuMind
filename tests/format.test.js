import { expect, it } from 'vitest';
import { daysAgo, filterChats, filterDocuments, timeAgo } from '../src/lib/format.js';

const now = new Date(2026, 5, 15, 12).getTime();
const day = 86400000;
const chat = (title, age, answer = '', docId = 'a') => ({
  title, updatedAt: now - age * day,
  messages: [{ role: 'user', text: title }, { role: 'assistant', text: answer, sources: [{ docId }] }],
});
const chats = [chat('Leave policy', 0, '24 days'), chat('Payday', 3, 'on the 28th', 'b'), chat('Old question', 40)];
const titles = (options) => filterChats(chats, options, now).map((c) => c.title);

it('searches titles and answers, in any word order', () => {
  expect(titles({ query: '28TH' })).toEqual(['Payday']);
  expect(titles({ query: 'days leave' })).toEqual(['Leave policy']);
});
it('filters by period and document', () => {
  expect(titles({ days: 1 })).toEqual(['Leave policy']);
  expect(titles({ days: 7 })).toHaveLength(2);
  expect(titles({ docId: 'b' })).toEqual(['Payday']);
  expect(titles({})).toHaveLength(3);
});
it('writes times in plain words', () => {
  expect(timeAgo(now - 20000, now)).toBe('just now');
  expect(timeAgo(now - 5 * 60000, now)).toBe('5 minutes ago');
  expect(timeAgo(now - day, now)).toBe('yesterday');
  expect(daysAgo(now - 13 * 3600000, now)).toBe(1);
});
it('filters and sorts documents', () => {
  const docs = [{ name: 'b.pdf', pages: 2, addedAt: 1, selected: true }, { name: 'a.pdf', pages: 9, addedAt: 2, selected: false }];
  expect(filterDocuments(docs, { sort: 'name' })[0].name).toBe('a.pdf');
  expect(filterDocuments(docs, { use: 'on' })).toHaveLength(1);
  expect(filterDocuments(docs, { query: 'B.P' })[0].name).toBe('b.pdf');
});
