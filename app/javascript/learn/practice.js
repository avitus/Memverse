// Keep punctuation and spacing in the reading line. The shared splitter also
// separates individual CJK characters without inserting spaces between them.
export function tokenize(text) {
  return window.splitByWords(text).map(raw => {
    const [, before, word, after] = raw.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{M}\p{N}]*)$/su);
    return { before, word, after };
  });
}

export function clean(text) {
  // The legacy scrubber removes the Chinese numeral 一, even as a standalone word.
  return text.normalize('NFC').split('一').map(part => window.scrub_text(part)).join('一');
}

export function chooseGaps(tokens) {
  const candidates = tokens.map(({ word }, index) => ({ index, size: clean(word).length }))
    .filter(item => item.size).sort((a, b) => b.size - a.size);
  const count = Math.max(1, Math.round(candidates.length / 5));
  const gaps = [];
  for (const { index } of candidates) {
    if (gaps.every(other => Math.abs(index - other) >= 3)) gaps.push(index);
    if (gaps.length === count) break;
  }
  return gaps.sort((a, b) => a - b);
}

// Align whole words so inserting or skipping a phrase does not shift every
// later comparison. Limit the matrix to the size of a single verse attempt.
export function compare(text, answer) {
  const words = value => tokenize(value).filter(token => clean(token.word));
  const source = words(text);
  const draft = words(answer);
  const a = source.map(token => clean(token.word));
  const b = draft.map(token => clean(token.word));
  const table = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) {
    for (let j = b.length - 1; j >= 0; j--) {
      table[i][j] = a[i] === b[j] ? 1 + table[i + 1][j + 1] : Math.max(table[i + 1][j], table[i][j + 1]);
    }
  }
  const matched = new Set(), kept = new Set(), gaps = new Set();
  let i = 0, j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { matched.add(i++); kept.add(j++); }
    else if (table[i + 1][j] >= table[i][j + 1]) { gaps.add(j); i++; }
    else j++;
  }
  if (i < a.length) gaps.add(j);
  return { source, draft, matched, kept, gaps, exact: a.length > 0 && matched.size === a.length && kept.size === b.length };
}
