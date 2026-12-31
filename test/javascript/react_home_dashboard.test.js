import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { Dashboard } from '../../app/javascript/home_dashboard/Dashboard';

function config(verses = 1, references = 1, total = 3) {
  return {
    heading: 'Today’s review',
    cards: [
      { kind: 'verse', count: verses, value: String(verses), path: '/review', primary: verses > 0,
        dueLabel: verses === 1 ? 'verse due' : 'verses due', actionLabel: verses === 1 ? 'Review verse' : 'Review verses', accessibleLabel: 'Review verses due today' },
      { kind: 'reference', count: references, value: String(references), path: '/test_ref', primary: verses === 0 && references > 0,
        dueLabel: references === 1 ? 'reference due' : 'references due', actionLabel: 'Review references', accessibleLabel: 'Review references due today' }
    ],
    streak: { label: 'Current streak', value: '2', unit: 'days' },
    collection: { label: 'Verses memorized', memorized: total ? 1 : 0, total, value: total ? '1' : '0', remainingText: 'of ' + total }
  };
}
let root;
const render = async props => act(async () => root.render(React.createElement(Dashboard, { config: props })));

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root'));
  vi.stubGlobal('fetch', vi.fn());
});
afterEach(async () => { await act(async () => root.unmount()); vi.unstubAllGlobals(); });

describe('React Home Dashboard', () => {
  it('keeps native review links, a single primary action, and an accessible progress meter', async () => {
    await render(config());
    expect([...document.querySelectorAll('a.review-card')].map(link => link.getAttribute('href'))).toEqual(['/review', '/test_ref']);
    expect(document.querySelectorAll('.first-due')).toHaveLength(1);
    expect(document.querySelector('.first-due').getAttribute('href')).toBe('/review');
    expect(document.querySelector('.first-due').getAttribute('aria-label')).toBe('Review verses due today');
    expect(document.querySelector('.first-due [aria-hidden="true"]').textContent).toBe('→');
    const meter = document.querySelector('progress');
    expect([meter.value, meter.max, meter.getAttribute('aria-label')]).toEqual([1, 3, 'Verses memorized']);
    expect([...document.querySelectorAll('dd')].map(element => element.textContent.trim())).toEqual(['2 days', '1 of 3']);
    expect(fetch).not.toHaveBeenCalled();
  });

  it('renders completed reviews as noninteractive sections and updates the primary action', async () => {
    await render(config());
    await render(config(0, 2));
    expect(document.querySelector('section.review-card').textContent).toContain('0 verses due');
    expect(document.querySelector('section.review-card').getAttribute('href')).toBeNull();
    expect(document.querySelector('section.review-card').getAttribute('tabindex')).toBeNull();
    expect(document.querySelector('.first-due').getAttribute('href')).toBe('/test_ref');
    expect(document.querySelectorAll('.review-card')).toHaveLength(2);
    await render(config(0, 0));
    expect([...document.querySelectorAll('section.review-card')].map(card => card.textContent)).toEqual(['0 verses due', '0 references due']);
    expect(document.querySelector('main a, .first-due')).toBeNull();
    expect(document.querySelector('progress')).not.toBeNull();
  });

  it('omits the meter for an empty collection while retaining both completed cards', async () => {
    const empty = config(0, 0, 0);
    empty.streak.value = '0';
    await render(empty);
    expect(document.querySelector('progress')).toBeNull();
    expect([...document.querySelectorAll('section.review-card')].map(card => card.textContent)).toEqual(['0 verses due', '0 references due']);
    expect([...document.querySelectorAll('dd')].map(element => element.textContent.trim())).toEqual(['0 days', '0 of 0']);
  });

  it('preserves server-formatted numbers and renders localized strings as plain text', async () => {
    const localized = config(1234, 0, 2345);
    localized.heading = '<img src=x onerror=alert(1)>';
    localized.cards[0].value = '1.234';
    localized.cards[0].dueLabel = 'Versículos pendientes';
    localized.cards[0].actionLabel = 'Repasar';
    localized.streak.value = '1.000';
    await render(localized);
    expect(document.querySelector('h1').textContent).toBe(localized.heading);
    expect(document.querySelector('img')).toBeNull();
    expect(document.querySelector('.review-count').textContent).toBe('1.234 Versículos pendientes');
    expect(document.querySelector('.heritage-primary').textContent).toContain('Repasar');
    expect(document.querySelector('dd strong').textContent).toBe('1.000');
  });
});
