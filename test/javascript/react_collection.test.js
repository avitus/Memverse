import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { Collection } from '../../app/javascript/manage_verses/Collection';

const columns = Object.fromEntries(['reference', 'translation', 'efactor', 'status', 'lastTested', 'nextTest', 'interval', 'attempts', 'refInterval', 'nextRefTest', 'tags', 'verification'].map(key => [key, key]));
const labels = {
  pause: 'Pause reviews', resume: 'Resume reviews', report: 'Report a text error', withdraw: 'Withdraw error report',
  search_help: 'Includes hidden columns in compact view.', ease_help: 'A higher ease score means the verse is easier to recall.',
  view_verse: 'View verse', show_letters: 'Show first letters',
  title: 'My verses', search: 'Search all columns', all: 'All verses', status: 'Status', view: 'View', compact: 'Compact', details: 'All details', add: 'Add verses',
  statuses: { Memorized: 'Memorized', Learning: 'Learning', Pending: 'Reviews paused' }, columns,
  selected: '%{count} selected', outside: '%{count} outside this filter', select_matching: 'Select all matching', clear: 'Clear selection', select_page: 'Select current page', select_verse: 'Select %{reference}', select_required: 'Select at least one verse.',
  range: '%{first}–%{last} of %{count}', no_matches: 'No matching verses', per_page: 'Per page', page: 'Page', previous: 'Previous', next: 'Next', format: 'Output format', screen: 'Screen', print: 'Print',
  delete_confirm: 'Delete %{count} selected verses?', report_error: 'Report error?', cancel_error: 'Cancel error?', save_error: 'Could not save. Reload.', verified: 'Verified', error_reported: 'Error Reported', editable: 'Editable', verification_pending: 'Pending Verification', unscheduled: 'N/A', empty: 'No verses.',
  actions: { show_selected: 'Show Selected', show_prompt: 'Show Prompt', delete_selected: 'Delete Selected' }
};
let root;
const click = async element => act(async () => element.click());
const button = text => [...document.querySelectorAll('button')].find(node => node.textContent === text);
const change = async (element, value) => act(async () => {
  const prototype = element.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, 'value').set.call(element, value);
  element.dispatchEvent(new Event(element.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }));
});
async function mount(verses) {
  await act(async () => root.render(React.createElement(Collection, { config: {
    labels, csrf: 'csrf-token', actionUrl: '/handle_verse_action', deleteUrl: '/delete_memverses', addUrl: '/add_verse',
    verses: verses || Array.from({ length: 55 }, (_, n) => ({ id: n + 1, reference: 'John 3:' + (n + 1), canonical: '43.3.' + (n + 1), status: n % 2 ? 'Pending' : 'Learning', tags: 'Hope', nextTest: '2026-12-01', nextRefTest: '2026-12-02', statusUrl: '/toggle/' + (n + 1), verified: true, errorFlag: false, flagUrl: '/flag/' + (n + 1) }))
  } })));
}
beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(document.getElementById('root'));
});
afterEach(async () => { await act(async () => root.unmount()); vi.restoreAllMocks(); vi.unstubAllGlobals(); });

describe('React verse collection', () => {
  it('retains hidden selections, selects all matching, and submits each ID once', async () => {
    await mount();
    await click(document.getElementById('mv_1'));
    await click(button('Next'));
    expect(document.getElementById('mv_1')).toBeNull();
    await change(document.getElementById('heritage-status'), 'Pending');
    expect(document.getElementById('heritage-selection-count').textContent).toContain('1 outside this filter');
    await click(button('Select all matching'));
    const data = new FormData(document.querySelector('form'));
    expect(data.getAll('mv[]')).toHaveLength(28);
    expect(new Set(data.getAll('mv[]')).size).toBe(28);
    expect(data.get('authenticity_token')).toBe('csrf-token');
    expect(document.querySelectorAll('tbody tr')).toHaveLength(25);
    await click(button('Clear selection'));
    expect(new FormData(document.querySelector('form')).getAll('mv[]')).toEqual([]);
  });

  it('sorts references numerically and preserves selection', async () => {
    await mount();
    await click(document.getElementById('mv_1'));
    await click(document.querySelector('thead a'));
    expect(document.querySelectorAll('tbody tr')[1].textContent).toContain('John 3:2');
    await click(document.querySelector('thead a'));
    expect(document.querySelector('tbody tr').textContent).toContain('John 3:55');
    expect(document.querySelector('th[aria-sort]').getAttribute('aria-sort')).toBe('descending');
    expect(new FormData(document.querySelector('form')).getAll('mv[]')).toEqual(['1']);
  });

  it('blocks empty actions and preserves hidden selections when deletion is cancelled', async () => {
    await mount();
    const form = document.querySelector('form');
    const submit = name => {
      const event = new SubmitEvent('submit', { bubbles: true, cancelable: true, submitter: form.querySelector('[name="' + name + '"]') });
      form.dispatchEvent(event);
      return event;
    };
    let event;
    await act(async () => { event = submit('Show'); });
    expect(event.defaultPrevented).toBe(true);
    expect(document.getElementById('heritage-selection-count').textContent).toBe(labels.select_required);
    await click(document.getElementById('mv_1'));
    await click(button('Next'));
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    await act(async () => { event = submit('Delete'); });
    expect(event.defaultPrevented).toBe(true);
    expect(new FormData(form).getAll('mv[]')).toEqual(['1']);
    window.confirm.mockReturnValue(true);
    await act(async () => { event = submit('Delete'); });
    expect(event.defaultPrevented).toBe(false);
    expect(form.getAttribute('action')).toBe('/delete_memverses');
    await act(async () => { submit('Prompt'); });
    expect(form.getAttribute('action')).toBe('/handle_verse_action');
  });

  it('searches hidden columns and keeps verification separate from its action', async () => {
    await mount();
    expect(document.body.textContent).toContain(labels.search_help);
    await change(document.getElementById('filter'), '2026-12-02');
    expect(document.getElementById('mv_1')).not.toBeNull();
    expect(document.getElementById('mv_2')).toBeNull();
    await change(document.getElementById('heritage-detail'), 'all');
    expect(document.body.textContent).not.toContain(labels.search_help);
    expect(document.body.textContent).toContain(labels.ease_help);
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ mv_error_flag: true }) }));
    await click(button(labels.report));
    expect(button(labels.withdraw).previousElementSibling.textContent).toBe(labels.error_reported);
  });

  it('updates status, scheduled dates, and filtered results from the server response', async () => {
    await mount();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ mv_status: 'Pending' }) }));
    await click(button(labels.pause));
    expect(document.querySelector('tbody tr').textContent).toContain('Reviews pausedResume reviewsN/A');
    expect(fetch).toHaveBeenCalledWith('/toggle/1', expect.objectContaining({ credentials: 'same-origin', headers: expect.objectContaining({ 'X-CSRF-Token': 'csrf-token' }) }));
    await change(document.getElementById('heritage-status'), 'Learning');
    expect(document.getElementById('mv_1')).toBeNull();
  });

  it('requires confirmation for reporting errors and blocks retries after an uncertain save', async () => {
    await mount();
    vi.spyOn(window, 'confirm').mockReturnValue(false);
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Disconnected')));
    await click(button(labels.report));
    expect(fetch).not.toHaveBeenCalled();
    window.confirm.mockReturnValue(true);
    await click(button(labels.report));
    expect(document.querySelector('[role="alert"]').textContent).toBe(labels.save_error);
    expect(button(labels.report).disabled).toBe(true);
    expect(button(labels.pause).disabled).toBe(true);
  });

  it('renders empty and no-match states without losing selected IDs', async () => {
    await mount();
    await click(document.getElementById('mv_1'));
    await change(document.getElementById('filter'), 'No such reference');
    expect(document.getElementById('heritage-range').textContent).toBe(labels.no_matches);
    expect(new FormData(document.querySelector('form')).getAll('mv[]')).toEqual(['1']);
    await act(async () => root.unmount());
    root = createRoot(document.getElementById('root'));
    await mount([]);
    expect(document.body.textContent).toContain('No verses.');
    expect(document.querySelector('a').getAttribute('href')).toBe('/add_verse');
  });
});
