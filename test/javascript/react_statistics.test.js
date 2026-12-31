import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { Statistics } from '../../app/javascript/progress/Statistics';

let root;
const mount = rows => act(async () => {
  root.render(React.createElement(Statistics, { rows, yearStart: '2025-02-28' }));
});
const click = element => act(async () => element.click());

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root'));
});
afterEach(async () => { await act(async () => root.unmount()); });

it('distinguishes a missing count from a recorded zero and plots a single snapshot', async () => {
  await mount([['2026-02-28', 0, null, 1024]]);
  expect(document.querySelector('.clock-reading').textContent).toBe('Feb 28, 2026 · 0');
  expect(document.querySelector('.clock-plot').innerHTML).not.toMatch(/NaN|Infinity/);
  expect(document.querySelector('[role=slider]')).toBeNull();
  const buttons = document.querySelectorAll('.clock-totals button');
  await click(buttons[1]);
  expect(buttons[1].textContent).toContain('—');
  expect(document.querySelector('[role=status]').textContent).toContain('No values');
  await click(buttons[2]);
  expect(document.querySelector('.clock-reading').textContent).toContain('1,024');
});

it('keeps the point labels aligned with sparse dates and resets the cursor when switching ranges', async () => {
  await mount([['2025-02-27', 1, 1, 1], ['2025-02-28', 10, 1, 1], ['2026-02-28', 10, 1, 1]]);
  const slider = () => document.querySelector('[role=slider]');
  expect(slider().getAttribute('aria-valuemax')).toBe('1');
  await click(document.querySelector('.clock-heading button:last-child'));
  expect(slider().getAttribute('aria-valuemax')).toBe('2');
  slider().getBoundingClientRect = () => ({ left: 5, width: 400 });
  await act(async () => slider().dispatchEvent(new MouseEvent('pointermove', { clientX: 7, bubbles: true })));
  expect(slider().getAttribute('aria-valuetext')).toBe('Feb 28, 2025 · 10');
  await click(document.querySelector('.clock-heading button:first-child'));
  expect(slider().getAttribute('aria-valuetext')).toBe('Feb 28, 2026 · 10');
});
