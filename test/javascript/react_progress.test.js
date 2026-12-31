import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { History, Progress } from '../../app/javascript/progress/Progress';
import { historyRows } from '../../app/javascript/progress/history';

const labels = {
  title: 'Your progress', eyebrow: 'A practice that grows', practice: 'Continue practicing',
  empty_title: 'Start with one verse.', empty_description: 'Your progress begins with your first review.',
  waiting_title: 'Your first review is waiting.', waiting_description: 'Rate a verse during review to see your progress here.', add: 'Add a verse',
  total: 'Of %{count} verses', minutes: '%{count} min', sessions: 'Days with review activity in the past year', days: 'Days', memorized: 'Memorized', learning: 'Learning',
  review_minutes: 'Review minutes', sessions_year: 'Days with review activity in the past year', verses: 'Verses',
  memory_title: 'Memorization history', consistency_title: 'Consistency over time',
  show: 'Show', year: '1 year', all: 'All time', loading: 'Loading your history…', load_error: 'History unavailable.', retry: 'Try again',
  no_recent_history: 'Choose All time.', no_history: 'No history yet.', chart_unavailable: 'Use the data table.',
  view_data: 'View chart data', memory_caption: 'Memorization history', consistency_caption: 'Consistency history', date: 'Date'
};
const memory = [[20, 21, 22], [10, 11, 12], ['2.5', null, 4], ['2024-11-27', '2024-11-28', '2025-11-28']];
const config = { labels, state: 'ready', stats: { total: 22, memorized: 12, sessions: 5, minutes: 4 },
  yearStart: '2024-11-28', memoryUrl: '/load_progress.json', consistencyUrl: '/load_consistency_progress.json', addUrl: '/add_verse', practiceUrl: '/test_verse_quick', referenceUrl: '/test_ref' };
let root, instances;
const response = payload => ({ ok: true, json: async () => payload });
const mountHistory = async props => act(async () => root.render(React.createElement(History, { memory: true, url: config.memoryUrl, yearStart: config.yearStart, labels, ...props })));
const click = async element => act(async () => element.click());
const setRange = async value => act(async () => {
  const select = document.querySelector('select');
  select.value = value;
  select.dispatchEvent(new Event('change', { bubbles: true }));
});

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root'));
  instances = [];
  vi.stubGlobal('Highcharts', { Chart: vi.fn(function(options) {
    this.options = options;
    this.destroy = vi.fn();
    instances.push(this);
  }) });
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response(memory)));
});
afterEach(async () => { await act(async () => root.unmount()); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('Progress history', () => {
  it('normalizes endpoint series order and rejects malformed history', () => {
    expect(historyRows(memory, true)[0]).toEqual({ date: '2024-11-27', values: [10, 20, 2.5] });
    expect(historyRows(memory, true)[1].values).toEqual([11, 21, 0]);
    expect(historyRows([[31], ['2025-11-28']], false)[0].values).toEqual([31]);
    expect(() => historyRows([[1], [], [], ['2025-11-28']], true)).toThrow();
    expect(() => historyRows([[1], ['not a date']], false)).toThrow();
    expect(() => historyRows([['broken'], ['2025-11-28']], false)).toThrow();
    expect(() => historyRows({ error: 'Sign in' }, true)).toThrow();
  });

  it('keeps the boundary day and uses the same filtered data for charts and tables', async () => {
    await mountHistory();
    expect(document.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(document.querySelector('tbody').textContent).toContain('2024-11-28');
    expect(instances[0].options.xAxis.categories).toEqual(['2024-11-28', '2025-11-28']);
    expect(instances[0].options.series[0].data).toEqual([11, 12]);
    expect(instances[0].options.series[2]).toMatchObject({ name: 'Review minutes', yAxis: 1, data: [0, 4] });
    await setRange('all');
    expect(instances[0].destroy).toHaveBeenCalledOnce();
    expect(instances[1].options.xAxis.categories).toHaveLength(3);
    expect(document.querySelectorAll('tbody tr')).toHaveLength(3);
    expect(fetch).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledWith(config.memoryUrl, expect.objectContaining({ credentials: 'same-origin', signal: expect.any(AbortSignal) }));
  });

  it('recreates themed charts and destroys charts and listeners on unmount', async () => {
    await mountHistory();
    await act(async () => document.dispatchEvent(new Event('heritage:theme')));
    expect(instances).toHaveLength(2);
    expect(instances[0].destroy).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledOnce();
    await act(async () => root.unmount());
    expect(instances[1].destroy).toHaveBeenCalledOnce();
    document.dispatchEvent(new Event('heritage:theme'));
    expect(instances).toHaveLength(2);
    root = createRoot(document.getElementById('root'));
  });

  it('offers independent retry without hiding the other chart', async () => {
    fetch.mockImplementation(async url => url === config.memoryUrl ? { ok: false } : response([[31], ['2025-11-28']]));
    await act(async () => root.render(React.createElement(Progress, { config })));
    expect(document.querySelector('[role="alert"]').textContent).toBe(labels.load_error);
    expect(document.querySelector('table caption').textContent).toBe(labels.consistency_caption);
    fetch.mockResolvedValue(response(memory));
    await click(document.querySelector('button'));
    expect(document.querySelector('[role="alert"]')).toBeNull();
    expect(document.querySelectorAll('table')).toHaveLength(2);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  it('handles malformed responses, empty history and no recent history', async () => {
    fetch.mockResolvedValueOnce(response({ error: 'Invalid response' }));
    await mountHistory();
    expect(document.querySelector('[role="alert"]')).not.toBeNull();
    fetch.mockResolvedValueOnce(response([[], [], [], []]));
    await click(document.querySelector('button'));
    expect(document.querySelector('[role="status"]').textContent).toBe(labels.no_history);
    expect(instances).toHaveLength(0);
    fetch.mockResolvedValue(response([[1], [2], [3], ['2020-01-01']]));
    await mountHistory({ url: '/different-history' });
    expect(document.querySelector('[role="status"]').textContent).toBe(labels.no_recent_history);
    await setRange('all');
    expect(document.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(instances[0].options.plotOptions.series.marker.enabled).toBe(true);
  });

  it('preserves accessible data if the chart library cannot render', async () => {
    vi.stubGlobal('Highcharts', undefined);
    await mountHistory();
    expect(document.querySelector('[role="status"]').textContent).toBe(labels.chart_unavailable);
    expect(document.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(document.querySelectorAll('thead th[scope="col"]')).toHaveLength(4);
    expect(document.querySelectorAll('tbody th[scope="row"]')).toHaveLength(2);
  });

  it('aborts outstanding requests when removed and ignores a late response', async () => {
    let resolve;
    fetch.mockReturnValue(new Promise(done => { resolve = done; }));
    await mountHistory();
    const signal = fetch.mock.calls[0][1].signal;
    expect(document.querySelector('[role="status"]').textContent).toBe(labels.loading);
    await act(async () => root.unmount());
    expect(signal.aborted).toBe(true);
    await act(async () => resolve(response(memory)));
    expect(instances).toHaveLength(0);
    root = createRoot(document.getElementById('root'));
  });

  it('does not load history for empty collections or accounts awaiting a first review', async () => {
    await act(async () => root.render(React.createElement(Progress, { config: { ...config, state: 'empty', stats: null } })));
    expect(document.body.textContent).toContain(labels.empty_description);
    expect(document.body.textContent).not.toContain(labels.empty_title);
    expect(document.querySelector('a[href="/test_verse_quick"]')).toBeNull();
    expect(document.querySelector('a[href="/add_verse"]')).not.toBeNull();
    await act(async () => root.render(React.createElement(Progress, { config: { ...config, state: 'waiting', stats: null } })));
    expect(document.body.textContent).toContain(labels.waiting_description);
    expect(document.body.textContent).not.toContain(labels.waiting_title);
    expect(document.querySelector('a[href="/test_verse_quick"]')).not.toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });
});
