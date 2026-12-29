/**
 * Join the text items that pdf.js returns for one page.
 * The viewer calls this too, so character positions always line up.
 */
export function joinItems(items) {
  let text = '';
  const ranges = []; // ranges[i] = where item i sits inside `text`
  for (const item of items) {
    if (item.str === undefined) continue; // a structure marker, not text
    const start = text.length;
    text += item.str;
    ranges.push({ start, end: text.length });
    if (item.hasEOL) text += '\n';
  }
  return { text, ranges };
}

/** Return an array with the text of every page. */
export async function extractPages(pdf, onProgress = () => {}) {
  const pages = [];
  for (let n = 1; n <= pdf.numPages; n++) {
    const page = await pdf.getPage(n);
    const content = await page.getTextContent();
    pages.push(joinItems(content.items).text);
    page.cleanup();
    onProgress(n / pdf.numPages);
  }
  return pages;
}

/**
 * Headers and footers repeat on every page and confuse the search.
 * We replace them with spaces of the same length, so positions do not move.
 */
export function hideRepeatedLines(pages) {
  if (pages.length < 3) return pages;
  const shape = (line) => line.replace(/\d+/g, '#').replace(/\s+/g, ' ').trim(); // "Page 3" and "Page 4" look the same
  const seenOn = new Map();
  for (const page of pages)
    for (const line of new Set(page.split('\n').map(shape))) seenOn.set(line, (seenOn.get(line) ?? 0) + 1);
  const repeated = (line) => shape(line) !== '' && seenOn.get(shape(line)) > pages.length / 2;
  const hidden = pages.map((page) =>
    page.split('\n').map((line) => (repeated(line) ? ' '.repeat(line.length) : line)).join('\n'),
  );

  // Invoices and forms use the same lines on every page as real content. Headers and footers
  // are only a small part of the text, so if we would hide a lot, hide nothing.
  const letters = (all) => all.join('').replace(/\s/g, '').length;
  return letters(hidden) < letters(pages) * 0.75 ? pages : hidden;
}
