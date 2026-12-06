import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { ChapterReview } from '../../app/javascript/chapter_review/ChapterReview';
import { memverse } from './helpers';

const labels = { title: 'Chapter Review', choose: 'Choose a chapter', introduction: 'Review the entire chapter', empty: 'No complete chapters',
  add: 'Add verses', chooseAnother: 'Choose another chapter', practice: 'Practice', typeVerse: 'Type the verse', rate: 'Rate',
  ratings: ['Forgot', 'Difficult', 'Fair', 'Good', 'Easy'], showVerse: 'Show Verse', hideVerse: 'Hide Verse', feedback: 'Live feedback',
  waiting: 'Waiting', correct: 'Correct', saving: 'Saving', saveError: 'Save uncertain; reload', reload: 'Reload chapter review',
  complete: 'Chapter reviewed.', completedCount: 'Verses reviewed', progress: 'View progress' };
const verse = (id, number = id) => ({ id, number, text: 'Praise the Lord, all you nations.', translation: 'NIV' });
const config = changes => ({ labels, reference: 'Psalm 117', verses: [verse(1), verse(2)], chapters: [], guess: '',
  rateUrl: '/mark_test_quick', reloadUrl: '/test_chapter?book_chapter=Psalm+117', chaptersUrl: '/pre_chapter',
  addUrl: '/add_verse', progressUrl: '/progress', ...changes });
const compare = (text, guess) => memverse.verseFeedback(text, guess, true, true, true);
const response = (data = { msg: null }, changes = {}) => ({ ok: true, redirected: false, json: async () => data, ...changes });
let root;
const render = async data => act(async () => root.render(React.createElement(ChapterReview, { config: data, compare })));
const click = async text => act(async () => [...document.querySelectorAll('button')].find(button => button.textContent === text).click());
const type = async value => act(async () => {
  const input = document.querySelector('textarea');
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(input, value);
  input.dispatchEvent(new Event('input', { bubbles: true }));
});
const compose = async name => act(async () => document.querySelector('textarea').dispatchEvent(new CompositionEvent(name, { bubbles: true })));

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root'));
  vi.stubGlobal('fetch', vi.fn());
});
afterEach(async () => { await act(async () => root.unmount()); vi.unstubAllGlobals(); });

describe('React chapter picker', () => {
  it('renders owned chapter links and an empty-account action without making requests', async () => {
    await render(config({ verses: null }));
    expect(document.body.textContent).toContain('No complete chapters');
    expect(document.querySelector('a').getAttribute('href')).toBe('/add_verse');
    await render(config({ verses: null, chapters: [{ reference: 'Psalm 117', status: 'Learning', url: '/test_chapter?book_chapter=Psalm+117' }] }));
    expect(document.querySelector('.chapter-review-choices a').textContent).toBe('Psalm 117Learning');
    expect(document.querySelector('.chapter-review-choices a').getAttribute('href')).toContain('book_chapter=Psalm+117');
    expect(fetch).not.toHaveBeenCalled();
  });
});

describe('React chapter session', () => {
  it('reuses full-word and first-letter matching without revealing untyped text', async () => {
    await render(config());
    expect(document.activeElement).toBe(document.querySelector('textarea'));
    expect(document.querySelector('#chapter-review-text').textContent).toBe('');
    expect(document.querySelector('.chapter-review-comparison').textContent).toBe('Waiting');
    await type('Praise');
    expect(document.querySelector('.chapter-review-comparison').textContent).not.toContain('nations');
    await type('Praise the Lord all you nations');
    expect(document.querySelector('.daily-review-correct').textContent).toBe('Correct');
    await type('p t l a y n');
    expect(document.querySelector('.daily-review-correct').textContent).toBe('Correct');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('reveals and hides only the current verse while keeping reviewed context', async () => {
    await render(config()); await click('Show Verse');
    expect(document.querySelector('#chapter-review-text').textContent).toContain(verse(1).text);
    await click('Hide Verse');
    expect(document.querySelector('#chapter-review-text').textContent).toBe('');
    fetch.mockResolvedValueOnce(response()); await click('4');
    expect(document.querySelectorAll('#chapter-review-text p')).toHaveLength(1);
    await click('Show Verse');
    expect(document.querySelectorAll('#chapter-review-text p')).toHaveLength(2);
    await click('Hide Verse');
    expect(document.querySelectorAll('#chapter-review-text p')).toHaveLength(1);
  });

  it('waits for the rating confirmation, locks duplicate clicks, and focuses the next verse', async () => {
    await render(config()); await type('My answer'); let finish;
    fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    await click('4'); await click('4');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(document.querySelector('h1').textContent).toContain('Psalm 117:1');
    expect(document.querySelector('textarea').value).toBe('My answer');
    expect(document.querySelector('textarea').disabled).toBe(true);
    expect(document.querySelectorAll('#chapter-review-text p')).toHaveLength(0);
    const [url, options] = fetch.mock.calls[0];
    expect(url.pathname).toBe('/mark_test_quick');
    expect(Object.fromEntries(url.searchParams)).toEqual({ mv: '1', q: '4' });
    expect(options).toMatchObject({ credentials: 'same-origin', cache: 'no-store' });
    await act(async () => finish(response({ msg: 'Memorized!' })));
    expect(document.querySelector('h1').textContent).toContain('Psalm 117:2');
    expect(document.querySelector('textarea').value).toBe('');
    expect(document.activeElement).toBe(document.querySelector('textarea'));
    expect(document.body.textContent).toContain('Memorized!');
  });

  it.each([1, 2, 3, 4, 5])('submits quality %i without requiring a typed answer', async quality => {
    await render(config()); fetch.mockResolvedValueOnce(response()); await click(String(quality));
    expect(fetch.mock.calls[0][0].searchParams.get('q')).toBe(String(quality));
    expect(document.querySelector('h1').textContent).toContain('Psalm 117:2');
  });

  it('uses supplied verse numbers including zero and stays on the full chapter at completion', async () => {
    await render(config({ verses: [verse(10, 0), verse(11, 1), verse(12, 5)] }));
    expect(document.querySelector('h1').textContent).toContain('Psalm 117:0');
    fetch.mockResolvedValue(response());
    await click('4'); expect(document.querySelector('h1').textContent).toContain('Psalm 117:1');
    await click('4'); expect(document.querySelector('h1').textContent).toContain('Psalm 117:5');
    await click('Show Verse'); await click('4');
    expect(document.querySelector('textarea')).toBeNull();
    expect(document.activeElement.textContent).toBe('Chapter reviewed.');
    expect(document.querySelectorAll('#chapter-review-text p')).toHaveLength(3);
    expect(document.querySelector('a[href="/progress"]')).not.toBeNull();
    expect(fetch.mock.calls.map(([url]) => url.searchParams.get('mv'))).toEqual(['10', '11', '12']);
  });

  it.each(['network', 'http', 'redirect', 'malformed'])('blocks further ratings after an uncertain %s response', async failure => {
    await render(config()); await type('Keep this answer');
    if (failure === 'network') fetch.mockRejectedValueOnce(new Error('Lost response'));
    else fetch.mockResolvedValueOnce(failure === 'http' ? response({}, { ok: false }) :
      failure === 'redirect' ? response({}, { redirected: true }) : response({}));
    await click('4'); await click('4');
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(document.querySelector('h1').textContent).toContain('Psalm 117:1');
    expect(document.querySelector('textarea').value).toBe('Keep this answer');
    expect(document.querySelector('textarea').disabled).toBe(true);
    expect(document.querySelector('[role="alert"]').textContent).toContain('Save uncertain; reload');
    expect(document.querySelector('[role="alert"] a').getAttribute('href')).toBe(config().reloadUrl);
    expect(document.querySelectorAll('#chapter-review-text p')).toHaveLength(0);
  });

  it('defers feedback and rating while an IME composition is active', async () => {
    await render(config()); await compose('compositionstart'); await type(verse(1).text);
    expect(document.querySelector('.chapter-review-comparison').textContent).toBe('Waiting');
    await click('4'); expect(fetch).not.toHaveBeenCalled();
    await compose('compositionend');
    expect(document.querySelector('.daily-review-correct').textContent).toBe('Correct');
    fetch.mockResolvedValueOnce(response()); await click('4'); expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('renders scripture and saved messages as text', async () => {
    await render(config({ verses: [{ ...verse(1), text: '<img src=x onerror=alert(1)>' }] }));
    await click('Show Verse');
    expect(document.querySelector('#chapter-review-text').textContent).toContain('<img');
    expect(document.querySelector('img')).toBeNull();
    fetch.mockResolvedValueOnce(response({ msg: '<script>alert(1)</script>' })); await click('4');
    expect(document.querySelector('.daily-review-status').textContent).toContain('<script>');
    expect(document.querySelector('script')).toBeNull();
  });

  it('ignores a save response after unmounting without submitting another request', async () => {
    await render(config()); let finish;
    fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; })); await click('4');
    await act(async () => root.unmount());
    await act(async () => finish(response()));
    expect(document.querySelector('#root').textContent).toBe('');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
