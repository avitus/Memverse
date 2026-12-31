import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { QuickStart } from '../../app/javascript/quick_start/QuickStart';
import { lookupVerse, popularVerses, savePreference } from '../../app/javascript/quick_start/api';
import { memverseLib } from './helpers';

const labels = { title: 'Quick start', introduction: 'Set up practice', steps: 'Setup steps', translationStep: 'Choose translation',
  translationNav: 'Translation', timeNav: 'Daily practice time', versesNav: 'Starter verses',
  timeStep: 'Choose time', versesStep: 'Choose verses', translation: 'Bible translation', minutes: 'Minutes per day',
  continue: 'Continue', back: 'Back', collection: 'My verses', saving: 'Saving', preferenceError: 'Preference failed',
  saved: 'Saved', target: 'Choose five', start: 'Start memorizing', find: 'Find a verse', reference: 'Reference',
  referenceHelp: 'Enter one verse', invalidReference: 'Invalid reference', searching: 'Searching', lookupError: 'Lookup failed',
  retry: 'Retry', missing: 'Missing text', verseText: 'Verse text', create: 'Create and add', popular: 'Popular verses',
  loadingPopular: 'Loading', popularError: 'Popular failed', noPopular: 'No suggestions', add: 'Add verse',
  inCollection: 'Saved in this translation', otherTranslation: 'Saved in another translation', saveError: 'Save failed' };
const config = { labels, translation: 'NIV', minutes: 5, owned: [], books: ['Psalm', 'John'],
  translations: { English: [['New International Version', 'NIV'], ['English Standard Version', 'ESV']] },
  translationUrl: '/set_translation/', timeUrl: '/set_time_alloc/', practiceUrl: '/review', collectionUrl: '/manage_verses' };
const verse = (n = 1) => ({ id: n, ref: `Ps 23:${n}`, text: `Verse ${n}`, book: 'Psalms', book_index: 19, chapter: 23, versenum: n, translation: 'NIV' });
const response = data => ({ ok: true, redirected: false, json: async () => data });
let root;
const mount = async (overrides = {}) => act(async () => root.render(React.createElement(QuickStart, { config: { ...config, ...overrides } })));
const click = async text => act(async () => [...document.querySelectorAll('button')].find(button => button.textContent === text).click());
const change = async (selector, value) => act(async () => {
  const element = document.querySelector(selector);
  const proto = element instanceof HTMLSelectElement ? HTMLSelectElement.prototype : element instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, 'value').set.call(element, value);
  element.dispatchEvent(new Event(element instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }));
});
const search = async value => { await change('#onboarding-reference', value); await act(async () => vi.advanceTimersByTimeAsync(200)); };
const start = async (items = [], overrides = {}) => {
  fetch.mockResolvedValueOnce(response()).mockResolvedValueOnce(response()).mockResolvedValueOnce(response(items));
  await mount(overrides); await click('Continue'); await click('Continue');
};
const count = () => document.querySelector('.onboarding-progress strong').textContent;
const posts = () => fetch.mock.calls.filter(([, options]) => options.method === 'POST');

beforeEach(() => {
  vi.useFakeTimers();
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<div id="root"></div>';
  document.head.innerHTML = '<meta name="csrf-token" content="test-token">';
  root = createRoot(document.getElementById('root'));
  vi.stubGlobal('fetch', vi.fn());
  vi.stubGlobal('parseVerseRef', memverseLib.parseVerseRef);
  vi.stubGlobal('cleanseVerseText', memverseLib.cleanseVerseText);
});
afterEach(async () => { await act(async () => root.unmount()); vi.useRealTimers(); vi.unstubAllGlobals(); });

describe('React Quick Start', () => {
  it('shows the numbered steps without the repeated setup summary', async () => {
    await mount();
    const steps = [...document.querySelectorAll('.onboarding-steps li')];
    expect(steps.map(step => step.firstElementChild.textContent)).toEqual(['1', '2', '3']);
    expect(steps.map(step => step.lastElementChild.textContent)).toEqual(['Translation', 'Daily practice time', 'Starter verses']);
    expect(steps[0].getAttribute('aria-current')).toBe('step');
    expect(document.querySelector('.onboarding').textContent).not.toContain(labels.introduction);
    expect(document.querySelector('.onboarding-choice span').textContent).toBe('New International Version');
    await change('#onboarding-translation', 'ESV');
    expect(document.querySelector('.onboarding-choice span').textContent).toBe('English Standard Version');
  });

  it('waits for preference saves, locks duplicate submits, and sends the selected translation and minutes', async () => {
    let finish;
    fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    await mount(); await change('#onboarding-translation', 'ESV');
    await click('Continue');
    await act(async () => document.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe('/set_translation/ESV');
    expect(document.querySelector('h2').textContent).toBe('Choose translation');
    await act(async () => finish(response()));
    expect(document.activeElement).toBe(document.querySelector('h2'));
    await change('#onboarding-minutes', '20');
    fetch.mockResolvedValueOnce(response()).mockResolvedValueOnce(response([]));
    await click('Continue');
    expect(fetch.mock.calls.map(([path]) => path)).toEqual(['/set_translation/ESV', '/set_time_alloc/20', '/get_popverses.json?tl=ESV']);
    expect(document.querySelector('[aria-current="step"]').textContent).toContain('Starter verses');
    expect(document.querySelector('h2').textContent).toBe('Choose verses');
  });

  it('keeps failed preferences on the same step and supports retry and back navigation', async () => {
    fetch.mockRejectedValueOnce(new Error('Offline'));
    await mount(); await click('Continue');
    expect(document.querySelector('[role="alert"]').textContent).toBe('Preference failed');
    fetch.mockResolvedValueOnce(response()); await click('Continue');
    fetch.mockResolvedValueOnce({ ok: true, redirected: true }); await click('Continue');
    expect(document.querySelector('h2').textContent).toBe('Choose time');
    await click('Back');
    expect(document.querySelector('h2').textContent).toBe('Choose translation');
    expect(posts()).toHaveLength(0);
  });

  it('counts only confirmed distinct references across popular suggestions, lookups, and existing translations', async () => {
    await start([verse(), verse(2)], { owned: ['19:23:1', '19:23:3', '19:23:4', '19:23:5'].map(key => [key, 'NIV']) });
    expect(count()).toBe('4');
    expect(document.querySelector('.onboarding-popular article').textContent).toContain(labels.inCollection);
    expect(document.querySelector('.onboarding-progress').textContent).toContain(labels.target);
    expect(document.querySelector('a[href="/review"]')).toBeNull();
    let finish;
    fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    await click('Add verse'); await click('Add verse');
    expect(count()).toBe('4'); expect(posts()).toHaveLength(1);
    await act(async () => finish(response({ msg: 'Added in another translation' })));
    expect(count()).toBe('5');
    expect(document.querySelector('.onboarding-progress').textContent).not.toContain(labels.target);
    expect(document.querySelector('.onboarding-announcement[role=status]').textContent).toContain('Ps 23:2');
    expect(document.querySelector('a[href="/review"]')).not.toBeNull();
    fetch.mockResolvedValueOnce(response(verse(2)));
    await search('Psalm 23:2');
    expect(document.querySelector('.onboarding-announcement').textContent).toBe('');
    expect(document.querySelector('.onboarding-verses section:first-child article').textContent).toContain(labels.otherTranslation);
    expect(document.querySelectorAll('.onboarding-verse button')).toHaveLength(0);
    expect(posts()[0][1].headers['X-CSRF-Token']).toBe('test-token');
  });

  it('does not count a rejected addition and safely retries a previously saved verse', async () => {
    await start([verse()]);
    fetch.mockResolvedValueOnce(response({ msg: 'Error' })); await click('Add verse');
    expect(count()).toBe('0'); expect(document.querySelector('[role="alert"]').textContent).toBe('Save failed');
    fetch.mockResolvedValueOnce(response({ msg: 'Previously Added' })); await click('Add verse');
    expect(count()).toBe('1');
  });

  it('retains a newly created verse when adding fails and retries only the add', async () => {
    await start(); fetch.mockResolvedValueOnce(response(null)); await search('Psalm 23:1');
    await change('textarea', 'The LORD is my shepherd.');
    fetch.mockResolvedValueOnce(response({ msg: 'Success', verse_id: 44 })).mockRejectedValueOnce(new Error('Offline'));
    await click('Create and add');
    expect(count()).toBe('0');
    expect(posts().map(([path]) => path)).toEqual(['/verses.json', '/add/44']);
    const body = JSON.parse(posts()[0][1].body);
    expect(body.verse).toMatchObject({ translation: 'NIV', book: 'Psalms', chapter: 23, versenum: 1 });
    fetch.mockResolvedValueOnce(response({ msg: 'Added' })); await click('Add verse');
    expect(count()).toBe('1');
    expect(posts().map(([path]) => path)).toEqual(['/verses.json', '/add/44', '/add/44']);
    fetch.mockResolvedValueOnce(response(null)); await search('Psalm 23:2');
    expect(document.querySelector('textarea').value).toBe('');
  });

  it('ignores obsolete lookup results and supports composition without showing stale add buttons', async () => {
    await start(); let finish;
    fetch.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    await search('Psalm 23:1');
    const signal = fetch.mock.calls.at(-1)[1].signal;
    fetch.mockResolvedValueOnce(response(verse(2))); await search('Psalm 23:2');
    expect(signal.aborted).toBe(true);
    await act(async () => finish(response(verse())));
    expect(document.querySelector('.onboarding-verse h3').textContent).toBe('Psalm 23:2');
    const input = document.querySelector('input');
    await act(async () => input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })));
    expect(document.querySelector('.onboarding-verse')).toBeNull();
    const calls = fetch.mock.calls.length;
    await search('Psalm 23:3'); expect(fetch).toHaveBeenCalledTimes(calls);
    fetch.mockResolvedValueOnce(response(verse(3)));
    await act(async () => input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })));
    await act(async () => vi.advanceTimersByTimeAsync(200));
    expect(document.querySelector('.onboarding-verse h3').textContent).toBe('Psalm 23:3');
  });

  it('handles read failures independently and renders verse text safely', async () => {
    fetch.mockResolvedValueOnce(response()).mockResolvedValueOnce(response()).mockRejectedValueOnce(new Error('Offline'));
    await mount(); await click('Continue'); await click('Continue');
    expect(document.querySelector('[role="alert"]').textContent).toContain('Popular failed');
    fetch.mockResolvedValueOnce(response([verse()])); await click('Retry');
    fetch.mockRejectedValueOnce(new Error('Offline')); await search('Psalm 23:1');
    expect(document.querySelector('[role="alert"]').textContent).toContain('Lookup failed');
    fetch.mockResolvedValueOnce(response({ ...verse(), text: '<img src=x onerror=alert(1)>' })); await click('Retry');
    await act(async () => vi.advanceTimersByTimeAsync(200));
    expect(document.querySelector('.onboarding-verses section:first-child article').textContent).toContain('<img src=x onerror=alert(1)>');
    expect(document.querySelector('img')).toBeNull(); expect(posts()).toHaveLength(0);
  });

  it('preserves saved progress when returning to setup and reloads suggestions after changing translation', async () => {
    await start([], { owned: ['19:23:1', '19:23:2', '19:23:3', '19:23:4', '19:23:5'].map(key => [key, 'NIV']) });
    expect(document.querySelector('a[href="/review"]')).not.toBeNull();
    await click('Back'); await click('Back'); await change('select', 'ESV');
    fetch.mockResolvedValueOnce(response()).mockResolvedValueOnce(response()).mockResolvedValueOnce(response([]));
    await click('Continue'); await click('Continue');
    expect(fetch.mock.calls.at(-1)[0]).toBe('/get_popverses.json?tl=ESV'); expect(count()).toBe('5');
  });

  it('cancels reads when leaving verse selection and rejects invalid references without requests', async () => {
    await start(); const calls = fetch.mock.calls.length;
    await search('not a reference'); expect(fetch).toHaveBeenCalledTimes(calls);
    const field = document.querySelector('#onboarding-reference');
    const help = document.querySelector('#onboarding-reference-help');
    expect(help.textContent).toBe(labels.referenceHelp);
    await act(async () => field.dispatchEvent(new Event('focusout', { bubbles: true })));
    expect(field.getAttribute('aria-invalid')).toBe('true');
    expect(help.textContent).toBe(labels.invalidReference);
    await search('Psalm');
    expect(help.textContent).toBe(labels.referenceHelp);
    expect(field.getAttribute('aria-invalid')).toBe('false');
    await search('  ');
    await act(async () => field.dispatchEvent(new Event('focusout', { bubbles: true })));
    expect(help.textContent).toBe(labels.referenceHelp);
    fetch.mockImplementationOnce(() => new Promise(() => {})); await search('Psalm 23:1');
    const signal = fetch.mock.calls.at(-1)[1].signal;
    await click('Back'); expect(signal.aborted).toBe(true);
  });
});

describe('Quick Start response validation', () => {
  it('rejects redirects and malformed data rather than offering incorrect or missing verses', async () => {
    fetch.mockResolvedValueOnce({ ok: true, redirected: true });
    await expect(savePreference('/set_translation/NIV')).rejects.toThrow();
    fetch.mockResolvedValueOnce(response({})); await expect(popularVerses('NIV')).rejects.toThrow();
    fetch.mockResolvedValueOnce(response([{ id: 'bad', ref: 'Ps 23:1', text: 'Text' }]));
    await expect(popularVerses('NIV')).rejects.toThrow();
    fetch.mockResolvedValueOnce(response({ ...verse(), translation: 'ESV' }));
    await expect(lookupVerse(memverseLib.parseVerseRef('Psalm 23:1'), 'NIV')).rejects.toThrow();
  });
});
