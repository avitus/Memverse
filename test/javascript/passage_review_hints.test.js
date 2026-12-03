import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { memverseLib } from './helpers.js';

const jquerySource = readFileSync('public/api/swagger-ui/lib/jquery-1.8.0.min.js', 'utf8');
const $ = new Function('window', jquerySource + '\nreturn window.jQuery.noConflict(true);')(window);
const source = readFileSync('app/assets/javascripts/memverse_passage_review.js', 'utf8');
const handleInput = new Function('$', 'flexibleTextMatch', source + '\nreturn mvPassageReviewHandleInput;')(
  $, memverseLib.flexibleTextMatch
);

describe('Passage review hints', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it.each([
    ['Down', 40, ''],
    ['Up', 38, 'shines']
  ])('%s clears a wrong guess and preserves typing during the hint', (_key, keyCode, nextHint) => {
    vi.useFakeTimers();
    document.body.innerHTML = '<span><input class="blank-word" name="light"><input class="blank-word" name="shines"></span>';
    const [current, next] = document.querySelectorAll('input');
    current.value = 'wrong';
    handleInput($(current), current.name, current.value, { keyCode });

    expect(current.value).toBe('');
    expect(current.placeholder).toBe('light');
    expect(next.value).toBe('');
    expect(next.placeholder).toBe(nextHint);

    current.value = 'li';
    handleInput($(current), current.name, current.value, { keyCode: 73 });
    vi.advanceTimersByTime(2000);
    expect(current.value).toBe('li');
    expect(current.placeholder).toBe('');
    expect(next.placeholder).toBe('');
  });
});
