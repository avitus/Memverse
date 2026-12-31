export function validRating(rating) {
  return rating && /^\d{4}-\d{2}-\d{2}$/.test(rating.day) && Number.isInteger(rating.attempt) && rating.attempt >= 0 &&
    (rating.quality === null || (Number.isInteger(rating.quality) && rating.quality >= 1 && rating.quality <= 5));
}

export async function readJSON(url, signal) {
  const response = await fetch(url, { signal, cache: 'no-store', credentials: 'same-origin', headers: { Accept: 'application/json' } });
  if (!response.ok || response.redirected) throw new Error('Request failed');
  return response.json();
}

export function validatePassages(data) {
  if (!Array.isArray(data) || data.some(passage => !Number.isInteger(passage.id) || passage.id <= 0 || typeof passage.ref !== 'string')) {
    throw new Error('Invalid passages');
  }
  return data;
}

export function validateVerses(data, passageId) {
  if (!Array.isArray(data) || data.some(verse => !Number.isInteger(verse.id) || verse.id <= 0 || verse.passage_id !== passageId ||
    typeof verse.text !== 'string' || typeof verse.tl !== 'string' || !Number.isInteger(verse.versenum) ||
    !Number.isFinite(verse.test_interval) || !/^\d{4}-\d{2}-\d{2}$/.test(verse.next_test) || !validRating(verse.rating))) {
    throw new Error('Invalid verses');
  }
  return data;
}

export async function saveRating(verse, quality, csrf) {
  const response = await fetch(`/review/verses/${verse.id}/rating`, {
    method: 'PATCH', credentials: 'same-origin', cache: 'no-store',
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
    body: JSON.stringify({ quality, previous: verse.rating.quality, day: verse.rating.day, attempt: verse.rating.attempt })
  });
  if (response.redirected || (!response.ok && response.status !== 409)) throw new Error('Save failed');
  const data = await response.json();
  if (!validRating(data?.rating)) throw new Error('Invalid rating');
  const sameAttempt = data.rating.day === verse.rating.day && data.rating.attempt === verse.rating.attempt;
  if (response.ok && (!sameAttempt || data.rating.quality !== quality)) throw new Error('Unconfirmed rating');
  return { ...data, conflict: response.status === 409, sameAttempt };
}
