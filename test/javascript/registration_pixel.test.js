import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'fs';

const load = new Function(fs.readFileSync('app/assets/javascripts/registration_pixel.js', 'utf8'));

function runPixel() {
  const tag = document.createElement('script');
  tag.dataset.pixelId = 'memverse-test';
  tag.dataset.eventId = 'event-test';
  vi.spyOn(document, 'currentScript', 'get').mockReturnValue(tag);
  const append = vi.spyOn(document.head, 'appendChild').mockImplementation(node => node);
  load();
  return append.mock.calls[0]?.[0];
}

describe('Memverse registration pixel', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('uses the server ID and sends only the completed registration after loading the SDK', () => {
    vi.stubGlobal('oaiq', vi.fn());
    const sdk = runPixel();
    expect(sdk.src).toBe('https://bzrcdn.openai.com/sdk/oaiq.min.js');
    expect(sdk.async).toBe(true);
    expect(window.oaiq).not.toHaveBeenCalled();
    sdk.onload();
    expect(window.oaiq.mock.calls).toEqual([
      ['init', { pixelId: 'memverse-test' }],
      ['measure', 'registration_completed', { type: 'customer_action' }, { event_id: 'event-test', opt_out: true }]
    ]);
  });

  it('tolerates a blocked SDK', () => {
    const sdk = runPixel();
    expect(() => sdk.onload()).not.toThrow();
  });

  it.each([{ globalPrivacyControl: true }, { doNotTrack: '1' }])('respects browser privacy choices', prefs => {
    vi.stubGlobal('navigator', prefs);
    expect(runPixel()).toBeUndefined();
  });
});
