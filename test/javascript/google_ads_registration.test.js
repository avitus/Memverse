import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';

const source = readFileSync('app/assets/javascripts/google_ads_registration.js', 'utf8');
const run = new Function('window', 'document', 'navigator', source);

function load(transactionId, privacy = {}) {
  const browser = {
    location: { href: 'https://www.memverse.com/?gclid=click&email=private&oppref=other#token' }
  };
  const script = document.createElement('script');
  if (transactionId) script.dataset.transactionId = transactionId;
  const appendChild = vi.fn();
  run(browser, { currentScript: script, head: { appendChild }, createElement: tag => document.createElement(tag) }, privacy);
  return { events: (browser.dataLayer || []).map(args => Array.from(args)), appendChild };
}

describe('Google Ads registration', () => {
  it('loads attribution on an ad landing without sending a signup or unrelated URL data', () => {
    const { events, appendChild } = load();
    expect(appendChild).toHaveBeenCalledTimes(1);
    expect(appendChild.mock.calls[0][0].src).toBe('https://www.googletagmanager.com/gtag/js?id=AW-1055933402');
    expect(events).toEqual([
      ['js', expect.any(Date)],
      ['config', 'AW-1055933402', {
        allow_ad_personalization_signals: false, send_page_view: false,
        page_location: 'https://www.memverse.com/?gclid=click', page_referrer: ''
      }]
    ]);
  });

  it('queues one conversion for the existing signup action with the server-issued transaction ID', () => {
    const { events } = load('unique-registration');
    expect(events.filter(([command]) => command === 'event')).toEqual([
      ['event', 'conversion', {
        send_to: 'AW-1055933402/s1AWCNDZ5wIQ2ofB9wM', transaction_id: 'unique-registration'
      }]
    ]);
  });

  it.each([{ globalPrivacyControl: true }, { doNotTrack: '1' }])('respects browser opt-out %o', privacy => {
    const { events, appendChild } = load('id', privacy);
    expect(events).toEqual([]);
    expect(appendChild).not.toHaveBeenCalled();
  });
});
