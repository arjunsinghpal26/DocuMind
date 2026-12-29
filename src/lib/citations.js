/**
 * Turn [1], [2][3] and [1, 2] in the answer into links that become buttons.
 * Numbers with no matching source are removed: the model invented them.
 */
export function linkCitations(text, sourceCount) {
  const used = new Set();
  const markdown = text.replace(/\s?\[(\d+(?:\s*,\s*\d+)*)\](?!\()/g, (_, list) =>
    list
      .split(',')
      .map(Number)
      .filter((n) => n >= 1 && n <= sourceCount)
      .map((n) => {
        used.add(n);
        return `[${n}](#source-${n})`;
      })
      .join(''),
  );
  return { markdown, used };
}
