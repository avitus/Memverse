// Progressive enhancements: Rails remains responsible for authentication and persistence.
(function () {
  'use strict';
  document.addEventListener('click', function (event) {
    var menu = document.querySelector('.heritage-header details[name="header-menu"][open]');
    if (menu && !menu.contains(event.target)) menu.open = false;
  }, true);

  document.addEventListener('click', function (event) {
    var toggle = event.target.closest('[data-password-toggle]');
    if (!toggle) return;
    var input = document.getElementById(toggle.getAttribute('data-password-toggle'));
    if (!input) return;
    var show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    toggle.textContent = show ? 'Hide' : 'Show';
    toggle.setAttribute('aria-pressed', String(show));
    toggle.setAttribute('aria-label', (show ? 'Hide ' : 'Show ') + (input.id.indexOf('confirmation') >= 0 ? 'password confirmation' : 'password'));
  });
  document.addEventListener('DOMContentLoaded', function () {
    var form = document.querySelector('.heritage-auth-form');
    if (!form) return;
    var password = form.querySelector('#user_password');
    var confirmation = form.querySelector('#user_password_confirmation');
    function validateConfirmation() {
      if (confirmation) confirmation.setCustomValidity(confirmation.value !== password.value ? 'Passwords do not match.' : '');
    }
    if (confirmation) {
      password.addEventListener('input', validateConfirmation);
      confirmation.addEventListener('input', validateConfirmation);
    }
    var errors = form.querySelector('#error_explanation');
    if (errors) { errors.setAttribute('role', 'alert'); errors.setAttribute('tabindex', '-1'); errors.focus(); }
  });
}());
(function () {
  document.addEventListener('DOMContentLoaded', function () {
    var button = document.getElementById('heritage-theme');
    if (!button) return;
    function apply(theme) {
      document.body.setAttribute('data-theme', theme);
      document.dispatchEvent(new Event('heritage:theme'));
      button.textContent = theme === 'dark' ? 'Light' : 'Dark';
      button.setAttribute('aria-label', theme === 'dark' ? 'Use light appearance' : 'Use dark appearance');
    }
    try { apply(localStorage.getItem('memverse-heritage-theme') || 'light'); } catch (_) { apply('light'); }
    button.addEventListener('click', function () { var theme = document.body.getAttribute('data-theme') === 'dark' ? 'light' : 'dark'; apply(theme); try { localStorage.setItem('memverse-heritage-theme', theme); } catch (_) {} });
  });
}());

// Remote additions must succeed before the action is replaced by a success state.
$(function () {
    if (!document.body.classList.contains('mv-heritage')) return;
    $('.quick-start-add-section').on('ajax:success', '.quick-start-add-button', function (event) {
        var data = event.detail && event.detail[0];
        if (!data || data.msg === 'Error') { $('#heritage-search-message').text('The verse could not be added. Please try again.'); return; }
        $(this).replaceWith($('<span class="verse-added" role="status"/>').text('✓ In your verses'));
        document.dispatchEvent(new Event('heritage:verse-added'));
    }).on('ajax:error', '.quick-start-add-button', function () { $('#heritage-search-message').text('The verse could not be added. Please try again.'); });
});
document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-distribution]');
    if (!button) return;
    document.querySelectorAll('[data-distribution]').forEach(function (item) { item.setAttribute('aria-pressed', String(item === button)); });
    document.querySelectorAll('[data-distribution-panel]').forEach(function (panel) { panel.hidden = panel.getAttribute('data-distribution-panel') !== button.getAttribute('data-distribution'); });
});
document.addEventListener('DOMContentLoaded', function () {
  var dashboard = document.querySelector('.dashboard-page');
  if (!dashboard) return;

  var search = dashboard.querySelector('#heritage-chapter-search');
  var filters = dashboard.querySelectorAll('[data-chapter-filter]');
  var rows = dashboard.querySelectorAll('.chapter-row');
  function filterChapters() {
    var selected = dashboard.querySelector('[data-chapter-filter][aria-pressed="true"]').dataset.chapterFilter;
    var query = search.value.trim().toLowerCase();
    var matches = 0;
    rows.forEach(function (row) {
      var reference = row.querySelector('strong').textContent.toLowerCase();
      row.hidden = (selected !== 'All' && selected !== row.dataset.status) || !reference.includes(query);
      if (!row.hidden) matches += 1;
    });
    var empty = dashboard.querySelector('[data-no-chapters]');
    if (empty) empty.hidden = matches > 0;
  }
  search.addEventListener('input', filterChapters);
  filters.forEach(function (button) {
    button.addEventListener('click', function () {
      filters.forEach(function (item) { item.setAttribute('aria-pressed', item === button); });
      filterChapters();
    });
  });
  var clear = dashboard.querySelector('[data-clear-chapters]');
  if (clear) clear.addEventListener('click', function () {
    search.value = '';
    filters[0].click();
    search.focus();
  });

  var cards = dashboard.querySelectorAll('.award-card');
  function showAward(selected) {
    cards.forEach(function (card) {
      var open = selected === card;
      var detail = document.getElementById(card.getAttribute('aria-controls'));
      card.setAttribute('aria-expanded', open);
      card.querySelector('.award-more span').textContent = open ? '−' : '+';
      detail.hidden = !open;
      detail.dataset.finish = card.dataset.finish;
      detail.querySelectorAll('[data-preview]').forEach(function (button) {
        button.setAttribute('aria-pressed', button.dataset.preview === card.dataset.finish);
      });
    });
  }
  cards.forEach(function (card) {
    var detail = document.getElementById(card.getAttribute('aria-controls'));
    card.addEventListener('click', function () {
      showAward(detail.hidden ? card : null);
    });
    detail.querySelector('.award-close').addEventListener('click', function () {
      showAward(null);
      card.focus();
    });
    detail.querySelectorAll('[data-preview]').forEach(function (button) {
      button.addEventListener('click', function () {
        detail.dataset.finish = button.dataset.preview;
        detail.querySelectorAll('[data-preview]').forEach(function (item) {
          item.setAttribute('aria-pressed', item === button);
        });
      });
    });
  });
});

$(function () {
  $('#heritage-reset-schedule').on('click', function (event) {
    event.preventDefault();
    if (!window.confirm('Reset your review schedule?')) return false;
    var link = $(this);
    $.getJSON(link.attr('href')).done(function () { window.location.reload(); }).fail(function () { link.after('<p role="alert">Your schedule could not be reset. Please try again.</p>'); });
    return false;
  });
});

// Suggested passages use the existing search and never add verses automatically.
document.addEventListener('click', function (event) {
  var suggestion = event.target.closest('[data-verse-suggestion]');
  var search = document.getElementById('js_flex-verse-search');
  if (!suggestion || !search) return;
  search.value = suggestion.getAttribute('data-verse-suggestion');
  flexversesearch(search.value);
  search.focus();
});

// The public Scripture exercise is local practice; it never saves account progress.
document.addEventListener('DOMContentLoaded', function () {
  var exercise = document.querySelector('[data-demo-exercise]');
  if (!exercise) return;
  var answer = document.getElementById('heritage-demo-answer');
  var status = document.querySelector('[data-demo-status]');
  var reveal = document.querySelector('[data-demo-reveal]');
  var next = document.querySelector('[data-demo-continue]');
  var shown = false;
  document.querySelectorAll('[data-demo-start]').forEach(function (button) {
    button.addEventListener('click', function (event) {
      event.preventDefault();
      document.querySelector('[data-demo-instruction]').hidden = true;
      document.querySelector('[data-demo-reading]').hidden = true;
      exercise.hidden = false;
      answer.focus();
    });
  });
  answer.addEventListener('input', function () {
    shown = false;
    reveal.textContent = 'Reveal the word';
    var word = answer.value.trim().toLowerCase();
    var correct = word === 'shepherd';
    status.textContent = correct ? 'Correct' : ('shepherd'.indexOf(word) === 0 ? '' : 'Try again');
    next.hidden = !correct;
  });
  reveal.addEventListener('click', function () {
    shown = !shown;
    answer.value = shown ? 'shepherd' : '';
    reveal.textContent = shown ? 'Hide the word' : 'Reveal the word';
    status.textContent = '';
    next.hidden = true;
    answer.focus();
  });
});

$(function () {
  var detail = $('.verse-detail');
  detail.find('[data-tag-suggestions]').each(function () {
    $(this).autocomplete({ source: this.dataset.tagSuggestions });
  });
  detail.on('submit', '[data-remove-tag-confirmation]', function (event) {
    if (!window.confirm(this.dataset.removeTagConfirmation)) event.preventDefault();
  });
});

// Adjacent verses are separate Rails pages. Keep their shared navigation rail
// at the same viewport position when someone browses partway down the page.
document.addEventListener('DOMContentLoaded', function () {
  var rail = document.querySelector('.verse-detail .verse-neighbors');
  if (!rail) return;
  var storageKey = 'heritage-adjacent-verse';
  try {
    var previous = JSON.parse(sessionStorage.getItem(storageKey));
    sessionStorage.removeItem(storageKey);
    if (previous && previous.to === location.href && previous.from === document.referrer &&
        Number.isFinite(previous.top)) {
      window.scrollBy({ top: rail.getBoundingClientRect().top - previous.top, behavior: 'instant' });
    }
  } catch (_) { /* Native navigation also works with storage disabled. */ }
  rail.addEventListener('click', function (event) {
    var link = event.target.closest('a[rel="next"], a[rel="prev"]');
    if (!link || event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey ||
        event.shiftKey || event.altKey || link.target) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify({
        from: location.href, to: link.href, top: rail.getBoundingClientRect().top
      }));
    } catch (_) { /* Use the default scroll position. */ }
  });
});

document.addEventListener('click', function (event) {
  if (!event.target.closest('[data-check-recall]')) return;
  var demo = event.target.closest('[data-review-demo]');
  function words(text) {
    return text.toLowerCase().replace(/['’]/g, '').match(/[a-z]+/g) || [];
  }
  var expected = words(demo.querySelector('[data-demo-text]').textContent);
  var attempt = words(demo.querySelector('textarea').value);
  var correct = 0;
  while (correct < expected.length && expected[correct] === attempt[correct]) correct++;
  var message = 'Start by typing the first word, or select Show verse.';
  if (correct === expected.length && correct === attempt.length) {
    message = 'Your answer matches the verse.';
  } else if (attempt.length) {
    message = correct + ' of ' + expected.length + ' words correct from the start. Compare your answer with the verse and try again.';
  }
  demo.querySelector('[role="status"]').textContent = message;
});

document.addEventListener('DOMContentLoaded', function () {
  var form = document.querySelector('.practice #mark_drill');
  if (!form) return;

  var input = form.querySelector('textarea');
  var answer = form.querySelector('#practice-answer span').textContent;
  var reveal = form.querySelector('[aria-controls="practice-answer"]');
  var prompts = form.querySelector('#practice-prompts');
  var echo = form.dataset.echo === 'true';
  var feedback = form.querySelector('.practice-echo');
  var words = feedback.querySelector('p');
  var status = feedback.querySelector('[role="status"]');
  var waiting = status.textContent;
  var length = splitByWords(answer).length;

  function expand(button, open) {
    button.setAttribute('aria-expanded', String(open));
    button.querySelector('span').textContent = open ? button.dataset.hide : button.dataset.show;
    document.getElementById(button.getAttribute('aria-controls')).hidden = !open;
    if (button === reveal) feedback.hidden = open;
  }

  function compare() {
    // Hiding the prompt does not change which answers qualify for first-letter entry.
    var result = verseFeedback(answer, input.value, echo, !prompts, true);
    var showWords = echo && input.value.trim() !== '';
    var message = waiting;
    if (result.correct) {
      message = '✓ ' + status.dataset.correct;
      expand(reveal, false);
    } else if (showWords) {
      message = splitByWords(input.value).length > length ? status.dataset.extra : status.dataset.feedback;
    }
    if (status.textContent !== message) status.textContent = message;
    words.hidden = !showWords;
    words.querySelector('span').textContent = showWords ? result.feedtext : '';
    feedback.dataset.correct = String(result.correct);
    reveal.hidden = result.correct;
  }

  form.querySelectorAll('.practice-tools button').forEach(function (button) {
    button.addEventListener('click', function () {
      expand(button, button.getAttribute('aria-expanded') !== 'true');
    });
  });
  form.querySelector('#practice-retry').addEventListener('click', function () {
    input.value = '';
    expand(reveal, false);
    compare();
    input.focus();
  });
  input.addEventListener('input', function (event) {
    if (!event.isComposing) compare();
  });
  input.addEventListener('compositionend', compare);
  compare();
  if (window.matchMedia('(pointer: fine)').matches) input.focus({ preventScroll: true });
});

document.addEventListener('DOMContentLoaded', function () {
  var schedule = document.querySelector('.mq-schedule');
  if (!schedule) return;

  schedule.querySelector('.mq-help').addEventListener('click', function () {
    schedule.querySelector('dialog').showModal();
  });
  if (schedule.querySelector('#quiz-countdown')) {
    quizSchedule.init();
  } else {
    quizSchedule.showLocalTimes();
  }
  var zone = schedule.querySelector('.mq-details small');
  if (zone) zone.hidden = false;
});
