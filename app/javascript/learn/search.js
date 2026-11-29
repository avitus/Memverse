export async function searchMemoryVerses(query, urls, signal) {
  let text = query.trim();
  if (text.length > 100) text = text.substring(0, 100).split(' ').slice(0, -1).join(' ');
  const verse = window.parseVerseRef(text);
  const passage = verse ? null : window.parsePassageRef(text);
  const path = verse ? urls.verse : passage ? urls.passage : urls.tag;
  const params = verse ? { bk: verse.bk, ch: verse.ch, vs: verse.vs }
    : passage ? { bk: passage.bk, ch: passage.ch, vs_start: passage.vs_start, vs_end: passage.vs_end }
      : { searchParams: text };
  const search = new URLSearchParams(Object.entries(params).filter(([, value]) => value != null));
  const response = await fetch(path + '?' + search, { signal, credentials: 'same-origin',
    headers: { Accept: 'application/json' }, cache: 'no-store' });
  if (!response.ok || response.redirected) throw new Error('Search failed');
  const data = await response.json();
  const verses = data == null ? [] : Array.isArray(data) ? data : [data];
  if (verses.some(item => !item?.id || typeof item.text !== 'string' || typeof item.ref !== 'string')) {
    throw new Error('Invalid search results');
  }
  return [...new Map(verses.map(item => [item.id, item])).values()];
}
