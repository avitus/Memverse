import { keyFor, reference } from '../add_verse/scripture';
export { addVerse, createVerse } from '../add_verse/scripture';

async function get(path, signal) {
  const response = await fetch(path, { credentials: 'same-origin', cache: 'no-store', signal,
    headers: { Accept: 'application/json' } });
  if (!response.ok || response.redirected) throw new Error('Request failed');
  return response;
}

export async function savePreference(path) {
  // The existing preference endpoints return an empty 200 response.
  await get(path);
}

export function verseKey(verse) {
  const parsed = window.parseVerseRef(verse.ref);
  if (!Number.isInteger(verse.id) || verse.id <= 0 || !parsed || typeof verse.text !== 'string') {
    throw new Error('Invalid verse');
  }
  return [parsed.bi, parsed.ch, parsed.vs].join(':');
}

export async function popularVerses(translation, signal) {
  const data = await (await get('/get_popverses.json?' + new URLSearchParams({ tl: translation }), signal)).json();
  if (!Array.isArray(data)) throw new Error('Invalid popular verses');
  return data.map(verse => ({ ...verse, key: verseKey(verse) }));
}

export async function lookupVerse(ref, translation, signal) {
  const params = { bk: ref.bk, ch: ref.ch, vs: ref.vs, tl: translation };
  const data = await (await get('/lookup_verse.json?' + new URLSearchParams(params), signal)).json();
  if (data === null) return null;
  const verse = { ...data, ref: reference(data) };
  if (verseKey(verse) !== [ref.bi, ref.ch, ref.vs].join(':') || data.translation !== translation) {
    throw new Error('Unexpected verse');
  }
  return { ...verse, key: keyFor(data) };
}
