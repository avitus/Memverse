import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { DailyReview } from '../../app/javascript/daily_review/DailyReview';
import { memverse } from './helpers';

const labels = { title: 'Daily verse review', verse: 'Verse', feedback: 'Live Feedback', upcoming: 'Upcoming Verses',
  showVerse: 'Show Verse', hideVerse: 'Hide Verse', showPrompts: 'Show prompts', hidePrompts: 'Hide prompts',
  typeVerse: 'Type the verse from memory', rate: 'Rate your performance', waiting: 'Waiting', correct: 'Correct',
  feedbackDisabled: 'Feedback disabled', help: 'Help', ratings: ['No idea', 'Familiar', 'Difficult', 'Hesitation', 'Perfect'],
  loading: 'Loading', saving: 'Saving', finishing: 'Finishing', nextError: 'Next failed; no rating submitted',
  saveError: 'Save uncertain; reload', reload: 'Reload review', queueError: 'Queue failed', retry: 'Retry upcoming verses',
  reviewed: 'Reviewed this session', skip: 'Skip to', cannotSkip: 'Cannot skip a due verse', more: 'More verses', none: 'None' };
const verse = (id, extra = {}) => ({ id, ref: `John 1:${id}`, tl: 'KJV', text: 'In the beginning was the Word.',
  versenum: id, feedback: true, mnemonic: 'I t b w t W.', skippable: false, ...extra });
const config = (extra = {}) => ({ labels, current: verse(1), prior: null, upcoming: [verse(1), verse(2)], userId: 7,
  nextUrl: '/test_next_verse', rateUrl: '/mark_test_quick', upcomingUrl: '/upcoming_verses.json',
  finishUrl: '/save_progress_report', progressUrl: '/progress', reloadUrl: '/test_verse_quick', ...extra });
const compare = (current, guess) => memverse.verseFeedback(current.text, guess, current.feedback,
  !current.mnemonic || current.mnemonic === '-', true);
const response = data => ({ ok: true, redirected: false, json: async () => data });
let root, navigate;
const render = async data => act(async () => root.render(React.createElement(DailyReview, { config: data, compare, navigate })));
const click = async text => act(async () => [...document.querySelectorAll('button')].find(button => button.textContent === text).click());
const type = async text => act(async () => {
  const input = document.querySelector('textarea');
  Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(input, text);
  input.dispatchEvent(new Event('input', { bubbles: true }));
});
const key = (type, code, extra = {}) => document.dispatchEvent(new KeyboardEvent(type, { code, shiftKey: true, bubbles: true, cancelable: true, ...extra }));
const shortcut = async code => act(async () => { key('keydown', 'Equal'); key('keydown', code); key('keyup', 'Equal'); });
const calls = () => fetch.mock.calls.map(([url]) => [url.pathname, Object.fromEntries(url.searchParams)]);

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root'));
  navigate = vi.fn();
  vi.stubGlobal('location', { ...window.location, origin: 'http://localhost:3000' });
  vi.stubGlobal('fetch', vi.fn());
});
afterEach(async () => { await act(async () => root.unmount()); vi.unstubAllGlobals(); });

describe('React Daily Verse Review', () => {
  it('reuses answer matching, hides a revealed correct answer, and safely renders text', async () => {
    await render(config());
    expect(document.activeElement).toBe(document.querySelector('textarea'));
    await click('Show Verse');
    expect(document.querySelector('#daily-review-answer').hidden).toBe(false);
    await type('in THE beginning was the word');
    expect(document.querySelector('.daily-review-correct').textContent).toBe('Correct');
    expect(document.querySelector('#daily-review-answer').hidden).toBe(true);
    expect(document.querySelector('.daily-review-comparison').textContent).toBe('In the beginning was the Word.');
    await type('<img src=x onerror=alert(1)>');
    expect(document.querySelector('img')).toBeNull();
    await click('Hide prompts');
    expect(document.querySelector('#daily-review-prompts').hidden).toBe(true);
    await act(async () => { key('keydown', 'Equal'); key('keydown', 'KeyP'); });
    expect(document.querySelector('#daily-review-prompts').hidden).toBe(false);
    // Keep the chord held while React rerenders after toggling prompts.
    await act(async () => key('keydown', 'KeyV'));
    await act(async () => key('keyup', 'Equal'));
    expect(document.querySelector('#daily-review-answer').hidden).toBe(false);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('retains first-letter and multilingual matching without emitting the legacy HTML badge', async () => {
    expect(compare(verse(1, { mnemonic: '' }), 'i t b w t w')).toMatchObject({ correct: true, feedtext: 'In the beginning was the Word.' });
    expect(compare(verse(1), 'i t b w t w').correct).toBe(false);
    expect(compare(verse(1, { text: '起初，神創造天地。' }), '起初神創造天地').correct).toBe(true);
    expect(memverse.verseFeedback('Jesus wept.', 'Jesus wept.', true, false).feedtext).toContain('id="matchbox"');
    await render(config({ current: verse(1, { text: '<script>alert(1)</script>', feedback: false, mnemonic: '' }), prior: { versenum: 0, text: '<img src=x>' } }));
    await click('Show Verse');
    expect(document.querySelector('#daily-review-answer').textContent).toContain('<script>alert(1)</script>');
    expect(document.querySelector('script, img')).toBeNull();
    await click('Hide Verse');
    expect(document.querySelector('.daily-review-comparison').textContent).toBe('Feedback disabled');
  });

  it('waits for a saved rating, suppresses double actions, then restores focus and refreshes the queue', async () => {
    let resolveSave;
    fetch.mockResolvedValueOnce(response({ finished: false, mv: verse(2), prior_mv: verse(1) }))
      .mockImplementationOnce(() => new Promise(resolve => { resolveSave = resolve; }))
      .mockResolvedValueOnce(response([verse(2), verse(3)]));
    await render(config());
    await type('In the beginning');
    await click('4');
    await click('4');
    await shortcut('Digit5');
    expect(document.querySelector('h1').textContent).toContain('John 1:1');
    expect(document.querySelector('textarea').value).toBe('In the beginning');
    expect(fetch).toHaveBeenCalledTimes(2);
    await act(async () => resolveSave(response({ msg: 'Well done' })));
    expect(document.querySelector('h1').textContent).toContain('John 1:2');
    expect(document.querySelector('textarea').value).toBe('');
    expect(document.activeElement).toBe(document.querySelector('textarea'));
    expect(document.querySelector('.daily-review-prior').textContent).toContain('In the beginning');
    expect(document.querySelector('.daily-review-status').textContent).toBe('Well done');
    expect(document.querySelector('.daily-review-queue').textContent).toContain('Reviewed this session: 1');
    expect([...document.querySelectorAll('.daily-review-queue li')].map(item => item.textContent)).toEqual(['John 1:3']);
    expect(calls()).toEqual([['/test_next_verse', { mv: '1' }], ['/mark_test_quick', { mv: '1', q: '4' }], ['/upcoming_verses.json', { mv_id: '2' }]]);
  });

  it('allows safe retry when loading the next verse fails before a rating is sent', async () => {
    fetch.mockRejectedValueOnce(new Error('Offline'));
    await render(config());
    await click('3');
    expect(document.querySelector('[role="alert"]').textContent).toBe(labels.nextError);
    expect(document.querySelector('textarea').disabled).toBe(false);
    fetch.mockResolvedValueOnce(response({ finished: true })).mockResolvedValueOnce(response({ msg: null })).mockResolvedValueOnce(response({ saved: true }));
    await shortcut('Digit3');
    expect(calls().filter(([path]) => path === '/mark_test_quick')).toHaveLength(1);
    expect(navigate).toHaveBeenCalledWith('/progress');
  });

  it.each(['network', 'login', 'malformed'])('blocks resubmission after an uncertain %s rating response', async failure => {
    fetch.mockResolvedValueOnce(response({ finished: false, mv: verse(2) }));
    if (failure === 'network') fetch.mockRejectedValueOnce(new Error('Lost response'));
    else fetch.mockResolvedValueOnce(failure === 'login' ? { ...response({}), redirected: true } : response({}));
    await render(config());
    await click('5');
    expect(document.querySelector('[role="alert"]').textContent).toContain(labels.saveError);
    expect(document.querySelector('[role="alert"] a').getAttribute('href')).toBe('/test_verse_quick');
    await shortcut('Digit5');
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(document.querySelector('h1').textContent).toContain('John 1:1');
    expect(navigate).not.toHaveBeenCalled();
  });

  it('finishes only after saving the final rating and progress report', async () => {
    let finish;
    fetch.mockResolvedValueOnce(response({ finished: true })).mockResolvedValueOnce(response({ msg: null }))
      .mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
    await render(config());
    await click('4');
    expect(navigate).not.toHaveBeenCalled();
    expect(calls()[2]).toEqual(['/save_progress_report', { user_id: '7' }]);
    await act(async () => finish(response({ saved: true })));
    expect(navigate).toHaveBeenCalledOnce();
  });

  it('does not resubmit a rating or redirect when saving the final progress report fails', async () => {
    fetch.mockResolvedValueOnce(response({ finished: true })).mockResolvedValueOnce(response({ msg: null }))
      .mockRejectedValueOnce(new Error('Lost report response'));
    await render(config());
    await click('4');
    await click('4');
    expect(document.querySelector('[role="alert"]').textContent).toContain(labels.saveError);
    expect(calls().filter(([path]) => path === '/mark_test_quick')).toHaveLength(1);
    expect(navigate).not.toHaveBeenCalled();
  });

  it('skips only an optional verse without rating it, and retries queue failures independently', async () => {
    fetch.mockResolvedValueOnce(response({ finished: false, mv: verse(2), mv_skip: verse(3), prior_mv_skip: verse(2) }))
      .mockRejectedValueOnce(new Error('Queue offline'));
    await render(config({ current: verse(1, { skippable: 'John 1:3' }) }));
    await shortcut('Period');
    expect(document.querySelector('h1').textContent).toContain('John 1:3');
    expect(document.querySelector('[role="alert"]').textContent).toContain(labels.queueError);
    fetch.mockResolvedValueOnce(response([verse(3), verse(4)]));
    await click(labels.retry);
    expect(document.querySelector('.daily-review-queue ul').textContent).toBe('John 1:4');
    expect(calls().some(([path]) => path === '/mark_test_quick')).toBe(false);
    await shortcut('Period');
    expect(document.querySelector('.daily-review-status').textContent).toBe(labels.cannotSkip);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('aborts an outstanding next-verse request and removes keyboard listeners on unmount', async () => {
    let requestSignal;
    fetch.mockImplementationOnce((url, options) => { requestSignal = options.signal; return new Promise(() => {}); });
    await render(config());
    await click('4');
    await act(async () => root.unmount());
    expect(requestSignal.aborted).toBe(true);
    await shortcut('Digit4');
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});
