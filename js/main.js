(function () {
  'use strict';

  var STORAGE_KEY = 'alexius-effects';
  var root = document.documentElement;
  var reducedMotionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;

  function readStoredEffects() {
    try {
      var saved = window.localStorage.getItem(STORAGE_KEY);
      if (saved === 'off' || saved === 'on') {
        return saved;
      }
    } catch (e) {
      // Ignore storage errors in restricted or private contexts.
    }
    return 'on';
  }

  function saveStoredEffects(state) {
    try {
      window.localStorage.setItem(STORAGE_KEY, state);
    } catch (e) {
      // Ignore storage errors in restricted or private contexts.
    }
  }

  function syncToggleButtons(enabled) {
    var buttons = document.querySelectorAll('[data-effects-toggle]');
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      btn.setAttribute('aria-pressed', String(enabled));
      var label = btn.querySelector('[data-effects-label]');
      if (label) {
        label.textContent = enabled ? 'Effects: On' : 'Effects: Off';
      }
    }
  }

  function revealAllImmediately() {
    var items = document.querySelectorAll('[data-reveal]');
    for (var i = 0; i < items.length; i++) {
      items[i].classList.add('is-revealed');
    }
  }

  function applyEffectsState(state, persist) {
    var enabled = state !== 'off';
    root.dataset.effects = enabled ? 'on' : 'off';
    syncToggleButtons(enabled);

    if (!enabled) {
      revealAllImmediately();
    }

    if (persist) {
      saveStoredEffects(enabled ? 'on' : 'off');
    }

    try {
      window.dispatchEvent(
        new CustomEvent('alexius:effects-change', { detail: { enabled: enabled } })
      );
    } catch (e) {
      // Ignore CustomEvent issues on legacy environments.
    }
  }

  function initRevealObserver() {
    var items = document.querySelectorAll('[data-reveal]');
    if (!items.length) return;

    var reduceMotion = reducedMotionQuery && reducedMotionQuery.matches;
    if (
      reduceMotion ||
      root.dataset.effects === 'off' ||
      typeof window.IntersectionObserver !== 'function'
    ) {
      revealAllImmediately();
      return;
    }

    root.classList.add('js-reveal-ready');

    var observer = new IntersectionObserver(
      function (entries) {
        for (var i = 0; i < entries.length; i++) {
          if (entries[i].isIntersecting) {
            entries[i].target.classList.add('is-revealed');
            observer.unobserve(entries[i].target);
          }
        }
      },
      { threshold: 0.01, rootMargin: '0px 0px -12px 0px' }
    );

    for (var j = 0; j < items.length; j++) {
      observer.observe(items[j]);
    }

    if (reducedMotionQuery) {
      var onMotionChange = function (e) {
        if (e.matches) {
          revealAllImmediately();
          observer.disconnect();
        }
      };
      if (typeof reducedMotionQuery.addEventListener === 'function') {
        reducedMotionQuery.addEventListener('change', onMotionChange);
      } else if (typeof reducedMotionQuery.addListener === 'function') {
        reducedMotionQuery.addListener(onMotionChange);
      }
    }
  }

  var initialState = readStoredEffects();
  applyEffectsState(initialState, false);

  var buttons = document.querySelectorAll('[data-effects-toggle]');
  for (var i = 0; i < buttons.length; i++) {
    buttons[i].addEventListener('click', function () {
      var next = root.dataset.effects === 'off' ? 'on' : 'off';
      applyEffectsState(next, true);
    });
  }

  initRevealObserver();
})();
