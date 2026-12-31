import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { PassageReview } from '../../app/javascript/passage_review/PassageReview';
import { saveRating, validatePassages, validateVerses } from '../../app/javascript/passage_review/api';

const labels = { title: 'Passage review', passages: 'Passages', upcoming: 'Upcoming passages', find: 'Find a passage',
  settingsHelp: 'Settings and help', finish: 'Finish and save', settings: 'Settings', textSize: 'Text size', small: 'Small', medium: 'Medium', large: 'Large',
  light: 'Light', dark: 'Dark', lightAppearance: 'Use light appearance', darkAppearance: 'Use dark appearance',
  keyboard: 'Keyboard', instructions: 'Fill the blanks', hints: 'Arrow hints', individual: 'Individual verses', references: 'References',
  ratings: ['Forgot', 'Difficult', 'Fair', 'Good', 'Easy'], bible: 'Holy Bible', romans: 'Romans', psalms: 'The Psalms', niv: 'NIV 1984',
  copyright: 'NIV copyright', yourRating: 'Your rating', reviewed: 'Passage reviewed.', next: 'Next passage',
  loading: 'Loading', saving: 'Saving rating', finishing: 'Saving progress', loadError: 'Load failed', progressError: 'Progress failed',
  saveError: 'Save failed', conflict: 'Check current rating', stale: 'Attempt changed; reload', reload: 'Reload', retry: 'Retry' };
const config = { labels, csrf: 'token', dueUrl: '/passages/due.json', saveProgressUrl: '/save_progress_report?user_id=1',
  progressUrl: '/progress', reloadUrl: '/review', individualUrl: '/test_verse_quick', referenceUrl: '/test_ref' };
const passage = id => ({ id, ref: `Psalm ${id}:1` });
const rating = (quality = null, attempt = 0) => ({ day: '2026-12-04', attempt, quality });
const verse = (id = 1, changes = {}) => ({ id, passage_id: id, versenum: 1, tl: 'NIV', text: 'Wilderness.',
  test_interval: 5, next_test: '2026-12-04', rating: rating(), ...changes });
const response = (data, status = 200) => ({ ok: status < 400, status, redirected: false, json: async () => data });
let root, navigate, observer;
const mount = async () => act(async () => root.render(React.createElement(PassageReview, { config, navigate,
  toolsHost: document.getElementById('tools') })));
const start = async (verses = [verse()], queue = [passage(1)]) => {
  fetch.mockResolvedValueOnce(response(queue)).mockResolvedValueOnce(response(verses)); await mount();
};
const click = async text => act(async () => [...document.querySelectorAll('button')].find(button => button.textContent === text).click());
const rate = async (quality, id = 1) => act(async () => document.querySelector(`[data-verse-id="${id}"] .rating-options button[value="${quality}"]`).click());
const change = async (selector, value) => act(async () => {
  const element = document.querySelector(selector);
  const proto = element instanceof HTMLSelectElement ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, value);
  element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
});
const patches = () => fetch.mock.calls.filter(([, options]) => options.method === 'PATCH');

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<header id="tools"></header><div id="root"></div>';
  const storage = new Map();
  vi.stubGlobal('localStorage', {
    getItem: key => storage.get(key) ?? null,
    setItem: (key, value) => storage.set(key, String(value))
  });
  root = createRoot(document.getElementById('root'));
  navigate = vi.fn();
  observer = { observe: vi.fn(), disconnect: vi.fn() };
  vi.stubGlobal('fetch', vi.fn());
  vi.stubGlobal('ResizeObserver', class { constructor() { return observer; } });
  vi.stubGlobal('mvDue', record => record.next_test <= '2026-12-04');
  vi.stubGlobal('verseBlankTokens', vi.fn(text => [{ word: text, blank: false }]));
  vi.stubGlobal('flexibleTextMatch', (word, input) => word.toLowerCase().replace(/\W/g, '') === input.toLowerCase().replace(/\W/g, ''));
  vi.stubGlobal('matchMedia', () => ({ matches: true }));
  vi.stubGlobal('scrollBy', vi.fn());
});
afterEach(async () => { await act(async () => root.unmount()); vi.unstubAllGlobals(); });

describe('React passage reader', () => {
  it('loads a private queue and renders due verses with future context, safely, without saving', async () => {
    await start([verse(1, { text: '<img src=x>' }), verse(2, { passage_id: 1, versenum: 2, next_test: '2026-12-05' })]);
    expect(fetch.mock.calls[1][0]).toBe('/passages/1/memverses.json?passage_review=1');
    expect(document.querySelectorAll('.reading-paragraph')).toHaveLength(1);
    expect(document.querySelectorAll('.verse-rating')).toHaveLength(1);
    expect(document.querySelector('.full-text').textContent).toContain('<img src=x>');
    expect(document.querySelector('img')).toBeNull();
    expect(document.querySelector('.heritage-review-footer')).toBeNull();
    expect(document.querySelector('#root').textContent).not.toContain(labels.copyright);
    expect(document.querySelector('#tools .heritage-reading-panel').textContent).toContain(labels.copyright);
    expect(patches()).toHaveLength(0);
    expect(document.querySelector('#tools .heritage-passage-picker')).toBeNull();
    expect(document.querySelector('#tools .heritage-reading-settings summary').textContent).toBe(labels.settingsHelp);
  });

  it('unlocks ratings only after blanks are completed and keeps completed ink through saving', async () => {
    verseBlankTokens.mockReturnValue([{ word: 'Wilderness.', blank: true }]);
    await start();
    expect(document.querySelector('.verse-rating').hidden).toBe(true);
    const leadingSpace = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    await act(async () => document.querySelector('input.blank-word').dispatchEvent(leadingSpace));
    expect(leadingSpace.defaultPrevented).toBe(true);
    await change('input.blank-word', 'Wilderness');
    expect(document.querySelector('input.blank-word')).toBeNull();
    expect(document.querySelector('.verse-rating').hidden).toBe(false);
    expect(document.activeElement.getAttribute('aria-label')).toBe('Verse 1, 1 of 5, Forgot');
    fetch.mockResolvedValueOnce(response({ rating: rating(4) })); await rate(4);
    expect(document.querySelector('.full-text').textContent).toBe('1Wilderness.');
    expect(document.querySelectorAll('.recall-word')).toHaveLength(1);
  });

  it('locks duplicate ratings, waits for confirmation, and keeps the receipt when correcting a saved grade', async () => {
    await start(); let finish;
    fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    await rate(4); await rate(4);
    expect(patches()).toHaveLength(1);
    expect(document.querySelector('.due-mv')).not.toBeNull();
    expect(document.querySelector('.heritage-next-passage')).toBeNull();
    expect(JSON.parse(patches()[0][1].body)).toEqual({ quality: 4, previous: null, day: '2026-12-04', attempt: 0 });
    expect(patches()[0][1].headers['X-CSRF-Token']).toBe('token');
    await act(async () => finish(response({ rating: rating(4) })));
    expect(document.querySelector('.due-mv')).toBeNull();
    expect(document.querySelector('.heritage-review-footer').textContent).toContain(labels.reviewed);
    expect(document.activeElement).toBe(document.querySelector('.heritage-next-passage'));
    await act(async () => document.querySelector('.saved-grade').click());
    fetch.mockResolvedValueOnce(response({ rating: rating(3) })); await rate(3);
    expect(JSON.parse(patches()[1][1].body)).toEqual({ quality: 3, previous: 4, day: '2026-12-04', attempt: 0 });
    expect(document.querySelector('.saved-grade').textContent).toBe('3');
    expect(document.querySelector('.rating-options').hidden).toBe(true);
    await act(async () => document.querySelector('.saved-grade').click());
    fetch.mockResolvedValueOnce(response({ rating: rating(3) })); await rate(3);
    expect(document.querySelector('.rating-options').hidden).toBe(true);
  });

  it('retries a lost rating response with the same receipt without advancing on failure', async () => {
    await start(); fetch.mockRejectedValueOnce(new Error('Lost response')); await rate(4);
    expect(document.body.textContent).toContain('Save failed');
    expect(document.querySelector('.due-mv')).not.toBeNull();
    fetch.mockResolvedValueOnce(response({ rating: rating(4) })); await rate(4);
    expect(patches()[0][1].body).toBe(patches()[1][1].body);
    expect(document.querySelector('.heritage-next-passage').hidden).toBe(false);
  });

  it('reconciles same-attempt conflicts and blocks writes when another attempt has superseded the receipt', async () => {
    await start(); fetch.mockResolvedValueOnce(response({ rating: rating(5) }, 409)); await rate(4);
    expect(document.querySelector('.saved-grade').textContent).toBe('5');
    expect(document.body.textContent).toContain('Check current rating');
    await act(async () => document.querySelector('.saved-grade').click());
    fetch.mockResolvedValueOnce(response({ rating: rating(null, 1) }, 409)); await rate(3);
    expect(document.body.textContent).toContain('Attempt changed; reload');
    expect(document.querySelector('a[href="/review"]')).not.toBeNull();
    expect(document.querySelector('.heritage-next-passage').disabled).toBe(true);
    await rate(4); expect(patches()).toHaveLength(2);
  });

  it('keeps unfinished passages in the queue, ignores stale reads, and permits independent read retries', async () => {
    await start([verse()], [passage(1), passage(2)]); let finish;
    fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; })); await click('Psalm 2:1');
    const signal = fetch.mock.calls.at(-1)[1].signal;
    fetch.mockResolvedValueOnce(response([verse()])); await click('Psalm 1:1');
    expect(signal.aborted).toBe(true);
    await act(async () => finish(response([verse(2)])));
    expect(document.querySelector('.passage-title').textContent).toBe('Psalm 1:1');
    expect(document.querySelector('.heritage-queue-count').textContent).toBe('1');
    fetch.mockRejectedValueOnce(new Error('Offline')); await click('Psalm 2:1');
    expect(document.querySelector('[role="alert"]').textContent).toContain('Load failed');
    fetch.mockResolvedValueOnce(response([verse(2)])); await click('Retry');
    expect(document.querySelector('[data-verse-id="2"]')).not.toBeNull();
    expect(patches()).toHaveLength(0);
  });

  it('saves progress only after the final passage and retries progress independently of ratings', async () => {
    await start(); fetch.mockResolvedValueOnce(response({ rating: rating(4) })); await rate(4);
    fetch.mockRejectedValueOnce(new Error('Offline')); await click('Finish and save');
    expect(navigate).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Progress failed');
    fetch.mockResolvedValueOnce(response({ saved: true })); await click('Retry');
    expect(navigate).toHaveBeenCalledWith('/progress');
    expect(patches()).toHaveLength(1);
    expect(fetch.mock.calls.at(-1)[0]).toBe(config.saveProgressUrl);
  });

  it('retries the initial queue and finishes an empty queue without rating anything', async () => {
    fetch.mockRejectedValueOnce(new Error('Offline')); await mount();
    expect(document.querySelector('[role="alert"]').textContent).toContain('Load failed');
    fetch.mockResolvedValueOnce(response([])).mockResolvedValueOnce(response({ saved: true })); await click('Retry');
    expect(navigate).toHaveBeenCalledWith('/progress'); expect(patches()).toHaveLength(0);
  });

  it('filters passages and retains reading size while switching', async () => {
    await start([verse()], [passage(1), passage(2), passage(3)]);
    await change('.heritage-queue-search', '3:1');
    expect([...document.querySelectorAll('.passage-list li')].filter(item => !item.hidden).map(item => item.textContent)).toEqual(['Psalm 3:1']);
    await change('#passage-reading-size', 'large');
    expect(document.body.dataset.readingSize).toBe('large');
    fetch.mockResolvedValueOnce(response([verse(3, { tl: 'KJV' })])); await click('Psalm 3:1');
    expect(document.body.textContent).not.toContain(labels.copyright);
    expect(document.querySelector('#passage-reading-size').value).toBe('large');
  });

  it('aborts pending reads and disconnects layout observation when leaving the page', async () => {
    await start([verse()], [passage(1), passage(2)]);
    fetch.mockImplementationOnce(() => new Promise(() => {})); await click('Psalm 2:1');
    const signal = fetch.mock.calls.at(-1)[1].signal;
    await act(async () => root.unmount());
    expect(signal.aborted).toBe(true); expect(observer.disconnect).toHaveBeenCalled();
  });
});

it('rejects malformed data and unconfirmed rating responses', async () => {
  expect(() => validatePassages({})).toThrow();
  expect(() => validateVerses([verse(1, { rating: {} })], 1)).toThrow();
  expect(() => validateVerses([verse(2)], 1)).toThrow();
  fetch.mockResolvedValueOnce(response({ rating: rating(3) })); await expect(saveRating(verse(), 4, 'token')).rejects.toThrow();
  fetch.mockResolvedValueOnce({ ...response({ rating: rating(4) }), redirected: true });
  await expect(saveRating(verse(), 4, 'token')).rejects.toThrow();
});
