import React, { act } from 'react';
import { createRoot } from 'react-dom/client';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { Profile } from '../../app/javascript/profile/Profile';
import { ClassicProfile } from '../../app/javascript/profile/ClassicProfile';

let root;
const find = selector => document.querySelector(selector);
const flags = ['auto_work_load', 'sync_subsections', 'all_refs', 'show_echo', 'show_email', 'newsletters'];
const choices = {
  gender: ['Male', 'Female'], language: ['English'], time_allocation: ['5', '10'],
  reminder_freq: ['Weekly'], max_interval: ['366'], mnemonic_use: ['Learning']
};
const saved = {
  name: 'Alex Smith', email: 'alex@example.com', translation: 'NIV', gender: null, language: 'English',
  country: 'United States', american_state: 'Maine', church: null, group: null, time_allocation: 5,
  max_interval: 366, reminder_freq: 'Weekly', mnemonic_use: 'Learning', auto_work_load: true,
  sync_subsections: false, all_refs: true, show_echo: true, show_email: false, newsletters: true, design: 'modern'
};

async function render(overrides = {}, Component = Profile) {
  const config = {
    choices, flags, saved, edits: {}, labels: { Country: 'Country', State: 'State', Church: 'Church', Group: 'Group' },
    help: {}, suggestions: { country: '/countries' }, canSwitch: true, authenticityToken: 'token',
    translations: { English: [['New International Version', 'NIV']] },
    updateUrl: '/profile/update/1', deleteUrl: '/users', ...overrides
  };
  await act(async () => root.render(React.createElement(Component, { config })));
}

const click = selector => act(async () => find(selector).click());
const submitted = () => Object.fromEntries([...new FormData(find('.profile-form'))].filter(([key]) => key.startsWith('settings[')));

beforeEach(() => {
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  document.body.innerHTML = '<div id="root"></div>';
  root = createRoot(find('#root'));
});
afterEach(async () => {
  await act(async () => root.unmount());
  delete document.body.dataset.theme;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('Modern profile', () => {
  it('keeps Current on the saved choice and submits only edits until discarded', async () => {
    await render();
    expect(find('#gender').value).toBe('');
    expect(find('#translation').value).toBe('NIV');
    expect(submitted()).toEqual({});
    expect(find('.save-buttons [type=submit]').disabled).toBe(true);
    await click('[aria-label="Classic"]');
    expect(submitted()).toEqual({ 'settings[design]': 'classic' });
    expect(find('#design-current').closest('label').querySelector('input').value).toBe('Modern');
    await click('#privacy input');
    expect(submitted()['settings[show_email]']).toBe('true');
    await click('.save-buttons [type=button]');
    expect(submitted()).toEqual({});
    expect(find('[aria-label="Modern"]').checked).toBe(true);
    expect(find('#privacy input').checked).toBe(false);
  });

  it('restores rejected edits and boolean values without replacing the saved account', async () => {
    await render({ error: 'Invalid email', edits: { email: 'bad', newsletters: 'false', time_allocation: '5' } });
    expect(find('[role=alert]').textContent).toBe('Invalid email');
    expect(submitted()).toEqual({ 'settings[email]': 'bad', 'settings[newsletters]': 'false' });
    await click('.save-buttons [type=button]');
    expect(find('#email').value).toBe(saved.email);
    expect(find('[role=alert]')).toBeNull();
  });

  it('starts with personal information in forced mode', async () => {
    await render({ canSwitch: false });
    expect(find('#design')).toBeNull();
    expect(find('.profile-form fieldset section').id).toBe('personal');
  });

  it('groups practice and privacy choices and shows help without changing settings', async () => {
    await render({ help: { pending: 'Start pending verses automatically', pending_help: 'About pending verses' } });
    expect([...document.querySelectorAll('.profile-grid > section')].map(panel => panel.id))
      .toEqual(['personal', 'affiliations', 'practice']);
    expect(document.querySelectorAll('#practice select')).toHaveLength(4);
    expect(document.querySelectorAll('#practice input[type=checkbox]')).toHaveLength(6);
    expect(find('#practice #privacy')).not.toBeNull();
    const help = 'button[aria-label="About Start pending verses automatically"]';
    await click(help);
    expect(find(help).getAttribute('aria-expanded')).toBe('true');
    expect(find('.profile-check p').textContent).toBe('About pending verses');
    await click(help);
    expect(find('.profile-check p')).toBeNull();
    expect(submitted()).toEqual({});
    expect(find('.profile-form .delete-disclosure')).toBeNull();
  });

  it('uses the existing country lookup and omits state when leaving the US', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ['Canada'] }));
    await render();
    expect(find('#american_state').value).toBe('Maine');
    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(find('#country'), 'Can');
      find('#country').dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => vi.advanceTimersByTimeAsync(220));
    expect(fetch).toHaveBeenCalledWith('/countries?term=Can', expect.objectContaining({ credentials: 'same-origin' }));
    expect(find('#country-matches option').value).toBe('Canada');
    expect(find('#american_state')).toBeNull();
    expect(submitted()).toEqual({ 'settings[country]': 'Can' });
  });

  it('reflects the active theme and isolates the destructive action from Save changes', async () => {
    await render();
    const preview = () => find('[aria-label="Modern"]').closest('label').querySelector('.design-art').innerHTML;
    const light = preview();
    document.body.dataset.theme = 'dark';
    await act(async () => document.dispatchEvent(new Event('heritage:theme')));
    expect(preview()).not.toBe(light);
    await click('.delete-disclosure');
    expect(find('#confirm-delete').form).toBe(find('#delete-profile'));
    expect(find('.delete-confirm button').form).toBe(find('#delete-profile'));
    expect(find('.delete-confirm button').disabled).toBe(true);
    expect(new FormData(find('#delete-profile')).get('_method')).toBe('delete');
    expect(new FormData(find('.profile-form')).get('_method')).toBe('patch');
  });
});

describe('Classic profile', () => {
  const classic = {
    saved: { ...saved, design: 'classic' }, switchLabel: 'Try Modern', designUrl: '/profile/design',
    infoIcon: '/blue-icon.png', syncWarning: 'Experimental - Use with Caution!'
  };

  it('shows a single light preview and separates draft fields from saved settings', async () => {
    await render(classic, ClassicProfile);
    const design = find('.cp-try').form;
    expect(design.getAttribute('action')).toBe('/profile/design');
    expect(document.querySelectorAll('.cp-invitation [role=img]')).toHaveLength(1);
    expect(Object.fromEntries(new FormData(design))).toEqual({
      _method: 'patch', authenticity_token: 'token', design: 'heritage'
    });
    expect(find('#user_translation').value).toBe('NIV');
    await click('#user_newsletters');
    expect(new FormData(design).get('draft[newsletters]')).toBe('false');
    expect(Object.fromEntries(new FormData(find('.cp-edit')))).toEqual({
      _method: 'patch', authenticity_token: 'token', 'classic_settings[newsletters]': 'false'
    });
    await click('.cp-save .cp-link');
    expect(find('#user_newsletters').checked).toBe(true);
    expect(new FormData(design).has('draft[newsletters]')).toBe(false);
  });

  it('keeps deletion separate from editing and trying Modern', async () => {
    await render(classic, ClassicProfile);
    await click('.delete-disclosure');
    expect(find('#confirm-delete').form).toBe(find('#delete-profile'));
    expect(find('.delete-confirm button').disabled).toBe(true);
    expect(find('.cp-try').form).not.toBe(find('#delete-profile'));
    expect(find('.cp-save button').form).toBe(find('.cp-edit'));
  });
});
