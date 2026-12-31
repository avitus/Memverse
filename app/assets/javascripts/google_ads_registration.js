(function () {
  'use strict';

  var script = document.currentScript;
  if (!script || navigator.globalPrivacyControl || navigator.doNotTrack === '1') return;

  var tagId = 'AW-1055933402';
  var transactionId = script.getAttribute('data-transaction-id');
  var page = new URL(window.location.href);
  var landing = new URL(page.pathname, page.origin);
  ['gclid', 'gbraid', 'wbraid', 'gclsrc'].forEach(function (key) {
    var value = page.searchParams.get(key);
    if (value) landing.searchParams.set(key, value);
  });

  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }

  gtag('js', new Date());
  gtag('config', tagId, {
    allow_ad_personalization_signals: false,
    send_page_view: false,
    page_location: landing.href,
    page_referrer: ''
  });

  if (transactionId) {
    gtag('event', 'conversion', {
      send_to: tagId + '/s1AWCNDZ5wIQ2ofB9wM',
      transaction_id: transactionId
    });
  }

  var loader = document.createElement('script');
  loader.async = true;
  loader.src = 'https://www.googletagmanager.com/gtag/js?id=' + tagId;
  document.head.appendChild(loader);
})();
