import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { Learn } from '../../app/javascript/learn/Learn';
import { compare, tokenize } from '../../app/javascript/learn/practice';
import { searchMemoryVerses } from '../../app/javascript/learn/search';
import { memverse } from './helpers';

const labels = { title: 'Learn a verse', find: 'Find your verses', query: 'Reference or tag',
  placeholder: 'Romans 3:2-5', searching: 'Searching', searchError: 'Search failed', retry: 'Search again',
  noResults: 'No matches', addVerses: 'Add verses', select: 'Practice', current: 'Current', queued: 'Queued', resultsPages: 'Result pages',
  previous: 'Previous', next: 'Next', empty: 'Choose a verse', blank: 'Blank', remove: 'Remove', add: 'Add',
  practiceList: 'Practice list', addVerse: 'Add to practice list', close: 'Close', gaps: 'Fill gaps', fill: 'Fill the gaps',
  read: 'Read', letters: 'First letters', recall: 'Recall', noHints: 'Retry hinted words', tryLetters: 'Try first letters',
  tryRecall: 'Try full recall', checkVerse: 'Check verse', tryAgain: 'Try again', nextVerse: 'Next verse',
  later: 'Retry after', verse: 'verse', correct: 'Every word correct.', finish: 'Finish practice',
  finished: 'Practice complete', skip: 'Skip to recall', showHint: 'Show hint', showWord: 'Show word' };
const verse = (id, extra = {}) => ({ id, ref: `John 1:${id}`, tl: 'KJV', text: 'In the beginning God created the heavens and the earth', mnemonic: 'I t b G c t h a t e', ...extra });
const config = { labels, query: '', addUrl: '/add_verse', urls: { verse: '/lookup_user_verse.json', passage: '/lookup_user_passage.json', tag: '/mv_tag_search.json' } };
const response = data => ({ ok: true, redirected: false, json: async () => data });
let root, search;
const mount = async (props = {}) => act(async () => root.render(React.createElement(Learn, { config, search, ...props })));
const button = text => [...document.querySelectorAll('button')].find(element => element.textContent === text);
const click = async element => act(async () => element.click());
const type = async (element, value, composing = false) => act(async () => {
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(element), 'value').set.call(element, value);
  element.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: composing }));
});
const tick = async (ms = 220) => act(async () => vi.advanceTimersByTimeAsync(ms));
const findVerses = async (query = 'John 1') => { await type(document.querySelector('#learn-query'), query); await tick(); };
const select = async id => click(document.querySelectorAll('.learn-results li')[id - 1].querySelector('button[aria-label]'));
const start = async (...initial) => mount({ config: { ...config, initial } });
const currentStage = () => document.querySelector('[aria-current="step"]').getAttribute('aria-label');
const key = async (element, key) => act(async () => element.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true })));

beforeEach(() => {
  vi.useFakeTimers();
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root'));
  search = vi.fn().mockResolvedValue([verse(1), verse(2), verse(3)]);
  vi.stubGlobal('fetch', vi.fn());
  vi.stubGlobal('splitByWords', memverse.splitByWords);
  vi.stubGlobal('scrub_text', memverse.scrub_text);
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () { this.open = false; this.dispatchEvent(new Event('close')); };
  vi.stubGlobal('parseVerseRef', memverse.parseVerseRef);
  vi.stubGlobal('parsePassageRef', memverse.parsePassageRef);
});
afterEach(async () => { await act(async () => root.unmount()); vi.useRealTimers(); vi.unstubAllGlobals();
  delete HTMLDialogElement.prototype.showModal;
  delete HTMLDialogElement.prototype.close; });

describe('Learn searches', () => {
  it.each([
    ['John 1:2', '/lookup_user_verse.json', { bk: 'John', ch: '1', vs: '2' }],
    ['John 1:2-4', '/lookup_user_passage.json', { bk: 'John', ch: '1', vs_start: '2', vs_end: '4' }],
    ['John 1', '/lookup_user_passage.json', { bk: 'John', ch: '1' }],
    ['creation & hope', '/mv_tag_search.json', { searchParams: 'creation & hope' }]
  ])('uses the existing user-owned lookup for %s', async (query, path, params) => {
    fetch.mockResolvedValue(response([verse(1)]));
    const signal = new AbortController().signal;
    expect(await searchMemoryVerses(query, config.urls, signal)).toEqual([verse(1)]);
    const url = new URL(fetch.mock.calls[0][0], 'http://localhost');
    expect(url.pathname).toBe(path);
    expect(Object.fromEntries(url.searchParams)).toEqual(params);
    expect(fetch.mock.calls[0][1]).toMatchObject({ signal, credentials: 'same-origin', cache: 'no-store' });
  });

  it('normalizes single, empty and duplicate results and rejects login redirects and malformed responses', async () => {
    for (const [payload, expected] of [[verse(1), [verse(1)]], [null, []], [[], []], [[verse(1), verse(1)], [verse(1)]]]) {
      fetch.mockResolvedValueOnce(response(payload));
      expect(await searchMemoryVerses('John 1:1', config.urls)).toEqual(expected);
    }
    for (const payload of [{ ...response([]), redirected: true }, { ...response([]), ok: false }, response({ error: 'Sign in' })]) {
      fetch.mockResolvedValueOnce(payload);
      await expect(searchMemoryVerses('John 1:1', config.urls)).rejects.toThrow();
    }
  });
});

describe('React Learn a Verse', () => {
  it('debounces, cancels stale searches, handles composition, and clears results with an empty query', async () => {
    let oldResult;
    search.mockImplementationOnce(() => new Promise(resolve => { oldResult = resolve; })).mockResolvedValueOnce([verse(2)]);
    await mount();
    await findVerses('John 1:1');
    const oldSignal = search.mock.calls[0][2];
    await findVerses('John 1:2');
    expect(oldSignal.aborted).toBe(true);
    await act(async () => oldResult([verse(1)]));
    expect(document.querySelector('.learn-results').textContent).toContain('John 1:2');
    expect(document.querySelector('.learn-results').textContent).not.toContain('John 1:1');
    const input = document.querySelector('#learn-query');
    await act(async () => input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })));
    await type(input, '希望', true);
    await tick();
    expect(search).toHaveBeenCalledTimes(2);
    await act(async () => input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })));
    await tick();
    expect(search).toHaveBeenCalledTimes(3);
    await type(input, '');
    expect(document.querySelector('.learn-results')).toBeNull();
  });

  it('offers retry and empty results without disturbing the current learning exercise', async () => {
    await start(verse(1)); await click(button('Fill the gaps'));
    await click(button('Add to practice list'));
    search.mockRejectedValueOnce(new Error('Offline'));
    await findVerses('missing');
    expect(document.querySelector('[role="alert"]').textContent).toContain('Search failed');
    search.mockResolvedValueOnce([]);
    await click(button('Search again')); await tick();
    expect(document.querySelector('.learn-search').textContent).toContain('No matches');
    expect(currentStage()).toBe('Fill gaps');
  });

  it('keeps a deduplicated list across pages and supports removal and switching verses', async () => {
    search.mockResolvedValue(Array.from({ length: 9 }, (_, i) => verse(i + 1)));
    await start(verse(1)); await click(button('Add to practice list')); await findVerses();
    expect(document.querySelectorAll('.learn-results li')).toHaveLength(7);
    await select(2); await select(2);
    await click(button('Next')); await select(2);
    await click(button('Previous'));
    expect(document.querySelector('button[aria-label="Current John 1:1 [KJV]"]').disabled).toBe(true);
    expect(document.querySelector('button[aria-label="Queued John 1:2 [KJV]"]').disabled).toBe(true);
    await type(document.querySelector('#learn-query'), '');
    expect(document.querySelectorAll('.learn-queue li')).toHaveLength(3);
    await click(document.querySelector('button[aria-label="Remove John 1:2 [KJV]"]'));
    await click(document.querySelector('.learn-queue li:last-child .ref'));
    expect(document.querySelector('h1').textContent).toBe('John 1:9');
    expect(currentStage()).toBe('Read');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('advances focus automatically, then waits for the learner to choose fewer cues', async () => {
    await mount(); await findVerses(); await select(1);
    await click(button('Fill the gaps'));
    expect(document.querySelectorAll('.slot input')).toHaveLength(2);
    await type(document.activeElement, 'BEGINNING!');
    expect(document.activeElement.closest('[data-word]').dataset.word).toBe('heavens');
    await type(document.activeElement, 'heavens');
    expect(currentStage()).toBe('Fill gaps');
    await click(button('Try first letters'));
    expect(document.querySelectorAll('.slot input')).toHaveLength(10);
    expect(document.querySelector('.answer').textContent).toBe('I');
    for (const word of verse(1).text.split(' ')) await type(document.activeElement, word);
    await click(button('Try full recall'));
    await type(document.querySelector('textarea'), verse(1).text.toUpperCase() + '!');
    await click(button('Check verse'));
    expect(document.body.textContent).toContain(labels.correct);
    await click(button('Finish practice'));
    expect(document.body.textContent).toContain(labels.finished);
    expect(document.querySelector('.nextline')).toBeNull();
    expect(document.querySelector('button[aria-label^="Practice list"]')).toBeNull();
  });

  it('reveals a letter then a word briefly and only repeats the hinted gap', async () => {
    await start(verse(1)); await click(button('Fill the gaps'));
    const input = document.activeElement;
    await type(input, 'be');
    await key(input, 'ArrowDown');
    expect(document.querySelector('.answer').textContent).toBe('b');
    await key(input, 'ArrowDown');
    expect(document.querySelector('.answer').textContent).toBe('beginning');
    expect(input.value).toBe('be');
    await tick(1800);
    expect(document.querySelector('.answer')).toBeNull();
    await type(input, 'beginning'); await type(document.activeElement, 'heavens');
    await click(button('Retry hinted words'));
    expect(document.querySelectorAll('.slot input')).toHaveLength(1);
    expect(document.activeElement.value).toBe('');
    await type(document.activeElement, 'beginning');
    expect(button('Try first letters')).toBeTruthy();
  });

  it('preserves multilingual spacing, punctuation and composition input', async () => {
    const text = '「希望」一。';
    expect(tokenize(text).map(t => t.before + t.word + t.after).join('')).toBe(text);
    expect(compare(text, '希望').exact).toBe(false);
    await start(verse(1, { text })); await click(document.querySelector('.steps button:nth-child(3)'));
    const input = document.activeElement;
    await type(input, '希', true);
    expect(document.activeElement).toBe(input);
    await act(async () => input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })));
    expect(document.activeElement.closest('[data-word]').dataset.word).toBe('望');
  });

  it('aligns omissions and substitutions, then returns for delayed recall with a blank answer', async () => {
    await start(verse(1), verse(2)); await click(button('Skip to recall'));
    await type(document.querySelector('textarea'), 'In the God created the heavens and the world');
    await click(button('Check verse'));
    expect([...document.querySelectorAll('mark')].map(el => el.textContent)).toEqual(['beginning', 'earth']);
    expect(document.querySelector('del').textContent).toBe('world');
    expect(compare('a b c', 'a z b c').exact).toBe(false);
    expect(compare('a b c', 'ab c').exact).toBe(false);
    await click(button('Retry after 1 verse'));
    expect(document.querySelector('h1').textContent).toBe('John 1:2');
    await click(button('Skip to recall')); await type(document.querySelector('textarea'), verse(2).text);
    await click(button('Check verse')); await click(button('Next verse'));
    expect(document.querySelector('h1').textContent).toBe('John 1:1');
    expect(currentStage()).toBe('Recall');
    expect(document.querySelector('textarea').value).toBe('');
    expect(document.body.textContent).not.toContain(verse(1).text);
  });

  it('renders scripture and prompts as text and aborts searches when unmounted', async () => {
    search.mockResolvedValueOnce([verse(1, { text: '<img src=x onerror=alert(1)>', mnemonic: '<script>alert(1)</script>' })]);
    await mount(); await findVerses(); await select(1);
    expect(document.querySelector('.learn-exercise').textContent).toBe('<img src=x onerror=alert(1)>');
    expect(document.querySelector('img, script')).toBeNull();
    search.mockImplementationOnce(() => new Promise(() => {}));
    await click(button('Add to practice list')); await findVerses('Another tag');
    const signal = search.mock.calls.at(-1)[2];
    await act(async () => root.unmount());
    expect(signal.aborted).toBe(true);
  });
});
