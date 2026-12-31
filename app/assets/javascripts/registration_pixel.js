(function () {
  'use strict';

  var tag = document.currentScript;
  if (!tag || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;

  var pixelId = tag.getAttribute('data-pixel-id');
  var eventId = tag.getAttribute('data-event-id');
  if (!pixelId || !eventId) return;

  var sdk = document.createElement('script');
  sdk.src = 'https://bzrcdn.openai.com/sdk/oaiq.min.js';
  sdk.async = true;
  sdk.onload = function () {
    if (typeof window.oaiq !== 'function') return;
    window.oaiq('init', { pixelId: pixelId });
    window.oaiq('measure', 'registration_completed', { type: 'customer_action' },
      { event_id: eventId, opt_out: true });
  };
  document.head.appendChild(sdk);
})();
