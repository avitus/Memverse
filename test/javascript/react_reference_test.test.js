import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { ReferenceTest } from '../../app/javascript/reference_test/ReferenceTest';
import { scoreAnswer, nextGrade } from '../../app/javascript/reference_test/scoring';
import { memverseLib } from './helpers';

const labels = { title: 'Reference test', progress: 'Progress', question: 'Question', reference: 'Reference',
  formatHelp: 'Enter a reference', submit: 'Check reference', recall: 'Running reference score', weighting: 'Previous 90%, latest 10%', dueOne: 'reference due today', dueOther: 'references due today',
  answered: 'answered', alternate: 'This verse also appears at',
  extraPractice: 'Keep practicing', history: 'Prior questions', yourAnswer: 'Your answer', noAnswer: 'No answer',
  scores: { 0: 'Incorrect', 1: 'Correct book', 5: 'Correct chapter', 10: 'Perfect' }, loading: 'Loading', saving: 'Saving',
  loadError: 'Load failed', retry: 'Retry', saveError: 'Save uncertain; reload', reload: 'Reload', empty: 'No active references', add: 'Add verses' };
const config = { labels, grade: 10, csrf: 'csrf-token', books: ['Genesis', 'Psalm', 'John'], nextUrl: '/test_next_ref.json',
  scoreUrl: '/score_ref', gradeUrl: '/save_ref_grade', progressUrl: '/progress', reloadUrl: '/test_ref', addUrl: '/add_verse' };
const question = (id = 1, extra = {}) => ({ due_refs: 1, mv: { id, ref: 'Ps 117:1', text: 'Praise the LORD, all you nations.' }, alt_refs: [], ...extra });
const response = data => ({ ok: true, redirected: false, json: async () => data });
const score = (answer, data) => scoreAnswer(answer, data, memverseLib.parseVerseRef, memverseLib.refTestState.calcRefScore);
let root;
const mount = async () => act(async () => root.render(React.createElement(ReferenceTest, { config, score, validReference: memverseLib.validVerseRef })));
const submit = async () => act(async () => document.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
const answer = async value => act(async () => {
  const input = document.querySelector('input');
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(input, value);
  input.dispatchEvent(new InputEvent('input', { bubbles: true }));
});
const retry = async () => act(async () => [...document.querySelectorAll('button')].find(button => button.textContent === 'Retry').click());
const posts = () => fetch.mock.calls.filter(([, options]) => options.method === 'POST');

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root'));
  vi.stubGlobal('fetch', vi.fn());
});
afterEach(async () => { await act(async () => root.unmount()); vi.unstubAllGlobals(); });

describe('Reference scoring compatibility', () => {
  it.each([['Psalm 117:1', 10], ['Ps 117:2', 5], ['Psalm 1:1', 1], ['John 1:1', 0], ['', 0], ['not a reference', 0]])('scores %s as %i', (guess, expected) => {
    expect(score(guess, question())).toEqual({ points: expected, alternate: null });
  });
  it('takes the best alternate match and preserves the rounded rolling grade', () => {
    expect(score('John 1:1', question(1, { alt_refs: ['Jn 1:1', 'bad ref'] }))).toEqual({ points: 10, alternate: 'Jn 1:1' });
    expect(score('John 1:2', question(1, { alt_refs: ['Jn 1:1'] }))).toEqual({ points: 5, alternate: 'Jn 1:1' });
    expect(score('Psalm 117:2', question(1, { alt_refs: ['Ps 117:3'] })).alternate).toBeNull();
    expect([nextGrade(10, 10), nextGrade(19, 5), nextGrade(23, 1), nextGrade(22, 0)]).toEqual([19, 23, 22, 20]);
  });
});

describe('React Reference Test', () => {
  it('loads a question, suggests books, and shows an accessible grade without changing data', async () => {
    fetch.mockResolvedValue(response(question()));
    await mount();
    expect(document.querySelector('blockquote').textContent).toBe(question().mv.text);
    expect(document.activeElement).toBe(document.querySelector('input'));
    expect(document.querySelectorAll('datalist option')).toHaveLength(3);
    expect(Number(document.querySelector('[role=meter]').getAttribute('aria-valuenow'))).toBe(10);
    expect(document.querySelector('#reference-question-heading').textContent).toBe('Question 1');
    expect(document.querySelector('.history-empty')).toBeNull();
    expect(document.body.textContent).toContain(labels.weighting);
    expect(document.querySelector('.recall-due').textContent).toBe('1 reference due today');
    await answer('Psalm 117:1');
    expect(document.querySelector('input').dataset.valid).toBe('true');
    expect(posts()).toHaveLength(0);
  });

  it('locks duplicate submissions and waits for both writes before updating grade/history or fetching another question', async () => {
    let finishScore, finishGrade;
    fetch.mockResolvedValueOnce(response(question()))
      .mockImplementationOnce(() => new Promise(resolve => { finishScore = resolve; }))
      .mockImplementationOnce(() => new Promise(resolve => { finishGrade = resolve; }))
      .mockResolvedValueOnce(response(question(1, { due_refs: 0 })));
    await mount(); await answer('Psalm 117:1'); await submit(); await submit();
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(Number(document.querySelector('[role=meter]').getAttribute('aria-valuenow'))).toBe(10);
    expect(document.querySelector('input').disabled).toBe(true);
    await act(async () => finishScore(response({ msg: 'Score recorded' })));
    expect(fetch).toHaveBeenCalledTimes(3);
    expect(document.querySelector('.reference-test-history li')).toBeNull();
    await act(async () => finishGrade(response(19)));
    expect(fetch.mock.calls.map(([path]) => path)).toEqual(['/test_next_ref.json', '/score_ref/1/10.json', '/save_ref_grade/19.json', '/test_next_ref.json']);
    expect(posts().every(([, options]) => options.headers['X-CSRF-Token'] === 'csrf-token' && options.credentials === 'same-origin')).toBe(true);
    expect(Number(document.querySelector('[role=meter]').getAttribute('aria-valuenow'))).toBe(19);
    expect(document.querySelector('.reference-session .attempt-score').textContent).toBe('10/10');
    expect(document.querySelector('.recall-needle').style.transform).toBe('rotate(-55.8deg)');
    expect(document.querySelector('.history-heading').textContent).toContain('1 answered');
    expect(document.querySelector('.history-empty')).toBeNull();
    expect(document.querySelector('.reference-test-history').textContent).toContain('Perfect');
    expect(document.querySelector('#reference-question-heading').textContent).toBe('Question 2');
    expect(document.querySelector('input').value).toBe('');
    expect(document.activeElement).toBe(document.querySelector('input'));
    expect(document.body.textContent).toContain('Keep practicing');
  });

  it('scores a blank answer as incorrect and handles a pool that becomes empty', async () => {
    fetch.mockResolvedValueOnce(response(question())).mockResolvedValueOnce(response({ msg: 'Score recorded' }))
      .mockResolvedValueOnce(response(9)).mockResolvedValueOnce(response({ mv: null, due_refs: 0, alt_refs: [] }));
    await mount(); await submit();
    expect(posts()[0][0]).toBe('/score_ref/1/0.json');
    expect(document.querySelector('.reference-test-history').textContent).toContain('No answer');
    expect(document.querySelector('form')).toBeNull();
    expect(document.body.textContent).toContain('No active references');
    expect(document.querySelector('a[href="/add_verse"]')).not.toBeNull();
  });

  it('retries initial and subsequent question failures without repeating saved writes', async () => {
    fetch.mockRejectedValueOnce(new Error('Offline'));
    await mount();
    expect(document.querySelector('[role="alert"]').textContent).toContain('Load failed');
    fetch.mockResolvedValueOnce(response(question())).mockResolvedValueOnce(response({ msg: 'Score recorded' }))
      .mockResolvedValueOnce(response(19)).mockRejectedValueOnce(new Error('Offline'));
    await retry(); await answer('Psalm 117:1'); await submit();
    expect(document.querySelector('[role="alert"]').textContent).toContain('Load failed');
    expect(Number(document.querySelector('[role=meter]').getAttribute('aria-valuenow'))).toBe(19);
    expect(document.querySelectorAll('.reference-test-history li')).toHaveLength(1);
    fetch.mockResolvedValueOnce(response(question(2)));
    await retry();
    expect(posts()).toHaveLength(2);
    expect(document.querySelector('#reference-question-heading').textContent).toBe('Question 2');
  });

  it.each(['score', 'grade', 'redirect', 'invalid-score', 'invalid-grade'])('requires reload after an uncertain %s save and prevents resubmission', async failure => {
    fetch.mockResolvedValueOnce(response(question()));
    if (failure === 'score') fetch.mockRejectedValueOnce(new Error('Lost response'));
    else if (failure === 'redirect') fetch.mockResolvedValueOnce({ ...response({}), redirected: true });
    else if (failure === 'invalid-score') fetch.mockResolvedValueOnce(response({ msg: 'Not allowed' }));
    else {
      fetch.mockResolvedValueOnce(response({ msg: 'Score recorded' }));
      if (failure === 'grade') fetch.mockRejectedValueOnce(new Error('Lost response'));
      else fetch.mockResolvedValueOnce(response(null));
    }
    await mount(); await answer('Psalm 117:1'); await submit();
    const count = fetch.mock.calls.length;
    expect(document.querySelector('[role="alert"]').textContent).toContain('Save uncertain');
    expect(document.querySelector('[role="alert"] a').getAttribute('href')).toBe('/test_ref');
    await submit();
    expect(fetch).toHaveBeenCalledTimes(count);
    expect(Number(document.querySelector('[role=meter]').getAttribute('aria-valuenow'))).toBe(10);
    expect(document.querySelectorAll('.reference-test-history li')).toHaveLength(0);
  });

  it('rejects malformed questions and renders scripture and prior answers as text', async () => {
    fetch.mockResolvedValueOnce(response({ mv: {}, due_refs: 0 }));
    await mount();
    expect(document.querySelector('[role="alert"]').textContent).toContain('Load failed');
    fetch.mockResolvedValueOnce(response(question(1, { mv: { ...question().mv, text: '<img src=x onerror=alert(1)>' } })))
      .mockResolvedValueOnce(response({ msg: 'Score recorded' })).mockResolvedValueOnce(response(9)).mockResolvedValueOnce(response(question()));
    await retry();
    expect(document.querySelector('blockquote').textContent).toBe('<img src=x onerror=alert(1)>');
    await answer('<script>alert(1)</script>'); await submit();
    expect(document.querySelector('.reference-test-history').textContent).toContain('<script>alert(1)</script>');
    expect(document.querySelector('img, script')).toBeNull();
  });

  it('does not submit an in-progress composition and cancels pending work on unmount', async () => {
    fetch.mockResolvedValueOnce(response(question()));
    await mount();
    const input = document.querySelector('input');
    await act(async () => input.dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true })));
    await submit();
    expect(posts()).toHaveLength(0);
    await act(async () => input.dispatchEvent(new CompositionEvent('compositionend', { bubbles: true })));
    let signal;
    fetch.mockImplementationOnce((path, options) => { signal = options.signal; return new Promise(() => {}); });
    await submit();
    await act(async () => root.unmount());
    expect(signal.aborted).toBe(true);
    expect(posts()).toHaveLength(1);
  });
});
