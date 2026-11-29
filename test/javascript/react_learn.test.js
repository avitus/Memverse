import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { Learn } from '../../app/javascript/learn/Learn';
import { LearningRound } from '../../app/javascript/learn/LearningRound';
import { searchMemoryVerses } from '../../app/javascript/learn/search';
import { memverse } from './helpers';

const labels = { title: 'Learn a verse', introduction: 'Learn', find: 'Find your verses', query: 'Reference or tag',
  placeholder: 'Romans 3:2-5', searching: 'Searching', searchError: 'Search failed', retry: 'Search again',
  noResults: 'No matches', addVerses: 'Add verses', select: 'Practice', selected: 'In practice', resultsPages: 'Result pages',
  previous: 'Previous', next: 'Next', practice: 'Learning exercise', empty: 'Choose a verse', wordHelp: 'Down arrow for a hint',
  blank: 'Blank', easier: 'Easier', harder: 'Harder', level: 'Level', levelComplete: 'Level complete', repeat: 'Repeat level 10',
  nextVerse: 'Next verse', practiceList: 'Practice list', queueEmpty: 'No queued verses', remove: 'Remove' };
const verse = (id, extra = {}) => ({ id, ref: `John 1:${id}`, tl: 'KJV', text: 'In the beginning God created the heavens and the earth', mnemonic: 'I t b G c t h a t e', ...extra });
const config = { labels, query: '', addUrl: '/add_verse', urls: { verse: '/lookup_user_verse.json', passage: '/lookup_user_passage.json', tag: '/mv_tag_search.json' } };
const matches = (a, b) => memverse.scrub_text(a) === memverse.scrub_text(b);
const response = data => ({ ok: true, redirected: false, json: async () => data });
let root, search;
const mount = async (props = {}) => act(async () => root.render(React.createElement(Learn, { config, tokensFor: memverse.verseBlankTokens, matches, search, ...props })));
const button = text => [...document.querySelectorAll('button')].find(element => element.textContent === text);
const click = async element => act(async () => element.click());
const type = async (element, value, composing = false) => act(async () => {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(element, value);
  element.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: composing }));
});
const tick = async (ms = 220) => act(async () => vi.advanceTimersByTimeAsync(ms));
const findVerses = async (query = 'John 1') => { await type(document.querySelector('#learn-query'), query); await tick(); };
const select = async id => click(document.querySelector(`button[aria-label="Practice John 1:${id} [KJV]"]`));

beforeEach(() => {
  vi.useFakeTimers();
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root'));
  search = vi.fn().mockResolvedValue([verse(1), verse(2), verse(3)]);
  vi.stubGlobal('fetch', vi.fn());
  vi.stubGlobal('parseVerseRef', memverse.parseVerseRef);
  vi.stubGlobal('parsePassageRef', memverse.parsePassageRef);
});
afterEach(async () => { await act(async () => root.unmount()); vi.useRealTimers(); vi.unstubAllGlobals(); });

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
    await mount(); await findVerses(); await select(1); await click(button('Harder'));
    search.mockRejectedValueOnce(new Error('Offline'));
    await findVerses('missing');
    expect(document.querySelector('[role="alert"]').textContent).toContain('Search failed');
    search.mockResolvedValueOnce([]);
    await click(button('Search again')); await tick();
    expect(document.querySelector('.learn-search').textContent).toContain('No matches');
    expect(document.querySelector('.learn-level-controls').textContent).toContain('Level 1 / 10');
  });

  it('keeps selection across result pages, prevents duplicates, removes queued verses, and resets the next verse to level 0', async () => {
    search.mockResolvedValue(Array.from({ length: 9 }, (_, index) => verse(index + 1)));
    await mount(); await findVerses();
    expect(document.querySelectorAll('.learn-results li')).toHaveLength(7);
    await select(1); await select(2); await select(2);
    await click(button('Next')); await select(9);
    expect(document.querySelectorAll('.learn-queue li')).toHaveLength(2);
    await click(document.querySelector('button[aria-label="Remove John 1:2 [KJV]"]'));
    await click(button('Previous'));
    expect(document.querySelector('button[aria-label="Practice John 1:1 [KJV]"]').disabled).toBe(true);
    await click(button('Harder'));
    await click(button('Next verse →'));
    expect(document.querySelector('.learn-practice h2').textContent).toContain('John 1:9');
    expect(document.querySelector('.learn-level-controls').textContent).toContain('Level 0 / 10');
    expect(button('Next verse →').disabled).toBe(true);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('advances levels automatically with existing normalization and repeats level 10 without moving the queue', async () => {
    await mount(); await findVerses(); await select(1); await select(2);
    expect(button('Easier').disabled).toBe(true);
    await click(button('Harder'));
    expect(document.querySelectorAll('.learn-exercise input')).toHaveLength(1);
    expect(document.activeElement).toBe(document.querySelector('.learn-exercise input'));
    await type(document.activeElement, 'BEGINNING!');
    expect(document.querySelector('.learn-level-controls').textContent).toContain('Level 2 / 10');
    for (let i = 2; i < 10; i++) await click(button('Harder'));
    expect(button('Harder').disabled).toBe(true);
    for (let i = 0; i < 10; i++) {
      const input = document.querySelector('.learn-exercise input');
      await type(input, input.closest('[data-word]').dataset.word);
      await tick(20);
    }
    expect(document.querySelector('.learn-practice h2').textContent).toContain('John 1:1');
    expect(document.querySelector('.learn-practice').textContent).toContain('Repeat level 10');
    expect(document.querySelectorAll('.learn-exercise input')).toHaveLength(10);
    await click(button('Easier'));
    expect(document.querySelector('.learn-level-controls').textContent).toContain('Level 9 / 10');
  });

  it('temporarily reveals words without accepting them, and waits for composition to finish', async () => {
    const onComplete = vi.fn();
    await act(async () => root.render(React.createElement(LearningRound, {
      labels, matches, onComplete, tokens: [{ word: '希望', blank: true }]
    })));
    const input = document.querySelector('input');
    await type(input, '希', true);
    await act(async () => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })));
    expect(input.value).toBe('希望');
    expect(onComplete).not.toHaveBeenCalled();
    await tick(1100);
    expect(input.value).toBe('希');
    await type(input, '希望', true);
    expect(onComplete).not.toHaveBeenCalled();
    await act(async () => input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })));
    expect(onComplete).toHaveBeenCalledOnce();
  });

  it('renders scripture and prompts as text and aborts searches when unmounted', async () => {
    search.mockResolvedValueOnce([verse(1, { text: '<img src=x onerror=alert(1)>', mnemonic: '<script>alert(1)</script>' })]);
    await mount(); await findVerses(); await select(1);
    expect(document.querySelector('.learn-exercise').textContent).toBe('<img src=x onerror=alert(1)>');
    expect(document.querySelector('img, script')).toBeNull();
    search.mockImplementationOnce(() => new Promise(() => {}));
    await findVerses('Another tag');
    const signal = search.mock.calls.at(-1)[2];
    await act(async () => root.unmount());
    expect(signal.aborted).toBe(true);
  });
});
