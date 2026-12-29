export const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;

export function fileSize(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

const relative = new Intl.RelativeTimeFormat('en', { numeric: 'auto' });

export function timeAgo(time, now = Date.now()) {
  const minutes = Math.round((time - now) / 60000);
  if (minutes > -1) return 'just now';
  if (minutes > -60) return relative.format(minutes, 'minute');
  const hours = Math.round(minutes / 60);
  if (hours > -24) return relative.format(hours, 'hour');
  const days = Math.round(hours / 24);
  if (days > -30) return relative.format(days, 'day');
  return new Date(time).toLocaleDateString('en', { day: 'numeric', month: 'short', year: 'numeric' });
}

const startOfDay = (time) => new Date(time).setHours(0, 0, 0, 0);
export const daysAgo = (time, now = Date.now()) => Math.round((startOfDay(now) - startOfDay(time)) / 86400000);

export const questionsIn = (chat) => chat.messages.filter((m) => m.role === 'user').length;

/** Find conversations by words in the title, questions or answers, by age, and by document. */
export function filterChats(chats, { query = '', days = Infinity, docId = '' }, now = Date.now()) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return chats.filter((chat) => {
    if (daysAgo(chat.updatedAt, now) >= days) return false;
    if (docId && !chat.messages.some((m) => m.sources?.some((s) => s.docId === docId))) return false;
    if (!words.length) return true;
    const text = [chat.title, ...chat.messages.map((m) => m.text)].join(' ').toLowerCase();
    return words.every((word) => text.includes(word));
  });
}

const SORTS = {
  newest: (a, b) => b.addedAt - a.addedAt,
  name: (a, b) => a.name.localeCompare(b.name),
  pages: (a, b) => b.pages - a.pages,
};

export function filterDocuments(documents, { query = '', use = 'all', sort = 'newest' }) {
  const text = query.trim().toLowerCase();
  return documents
    .filter((d) => d.name.toLowerCase().includes(text))
    .filter((d) => use === 'all' || d.selected === (use === 'on'))
    .sort(SORTS[sort]);
}
