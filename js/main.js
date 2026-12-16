(function () {
  'use strict';

  var EFFECTS_KEY = 'alexius-effects';
  var THEME_KEY = 'alexius-theme';
  var root = document.documentElement;
  var reducedMotionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : null;
  var finePointerQuery = window.matchMedia
    ? window.matchMedia('(hover: hover) and (pointer: fine)')
    : null;

  var themeTransitionTimer = 0;

  /* ------------------------------------------------------------------------
     Storage helpers (wrapped in try/catch)
     ------------------------------------------------------------------------ */
  function readStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (e) {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (e) {
      // Ignore storage errors in restricted or private contexts.
    }
  }

  /* ------------------------------------------------------------------------
     Light / Dark Theme with 0.6s smooth transition
     ------------------------------------------------------------------------ */
  function getInitialTheme() {
    if (root.dataset.theme === 'dark' || root.dataset.theme === 'light') {
      return root.dataset.theme;
    }
    var saved = readStorage(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    return 'light';
  }

  function syncThemeButtons(theme) {
    var isDark = theme === 'dark';
    var buttons = document.querySelectorAll('[data-theme-toggle]');
    for (var i = 0; i < buttons.length; i++) {
      var btn = buttons[i];
      btn.setAttribute('aria-pressed', String(isDark));
      var label = btn.querySelector('[data-theme-label]');
      if (label) {
        label.textContent = isDark ? 'Light' : 'Dark';
      }
    }
    var metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', isDark ? '#0F1813' : '#1B4332');
    }
  }

  function applyTheme(theme, animate, persist) {
    var next = theme === 'dark' ? 'dark' : 'light';
    var reduceMotion = reducedMotionQuery && reducedMotionQuery.matches;

    if (animate && !reduceMotion) {
      root.classList.add('theme-transitioning');
      window.clearTimeout(themeTransitionTimer);
      themeTransitionTimer = window.setTimeout(function () {
        root.classList.remove('theme-transitioning');
      }, 650);
    }

    root.dataset.theme = next;
    syncThemeButtons(next);

    if (persist) {
      writeStorage(THEME_KEY, next);
    }
  }

  /* ------------------------------------------------------------------------
     Effects Toggle (cursor, hitmarker, sound, smooth scroll, reveals)
     ------------------------------------------------------------------------ */
  function readStoredEffects() {
    var saved = readStorage(EFFECTS_KEY);
    return saved === 'off' ? 'off' : 'on';
  }

  function syncEffectsButtons(enabled) {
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
    syncEffectsButtons(enabled);

    if (!enabled) {
      revealAllImmediately();
    }

    if (persist) {
      writeStorage(EFFECTS_KEY, enabled ? 'on' : 'off');
    }

    syncSmoothScroll();

    try {
      window.dispatchEvent(
        new CustomEvent('alexius:effects-change', { detail: { enabled: enabled } })
      );
    } catch (e) {
      // Ignore CustomEvent issues on legacy environments.
    }
  }

  /* ------------------------------------------------------------------------
     Smooth Scroll (silky wheel damping + smooth anchor links)
     Disabled automatically under Effects: Off or prefers-reduced-motion.
     ------------------------------------------------------------------------ */
  var wheelAttached = false;
  var scrollRaf = 0;
  var currentY = window.scrollY || 0;
  var targetY = currentY;
  var isAnimatingScroll = false;

  function maxScrollY() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  function clampY(y) {
    return Math.max(0, Math.min(maxScrollY(), y));
  }

  function canUseSmoothScroll() {
    var reduceMotion = reducedMotionQuery && reducedMotionQuery.matches;
    return root.dataset.effects !== 'off' && !reduceMotion;
  }

  function stopSmoothScrollAnim() {
    if (scrollRaf) {
      window.cancelAnimationFrame(scrollRaf);
      scrollRaf = 0;
    }
    isAnimatingScroll = false;
  }

  function scrollToImmediate(y) {
    try {
      window.scrollTo({ top: y, left: 0, behavior: 'instant' });
    } catch (e) {
      window.scrollTo(0, y);
    }
  }

  function stepSmoothScroll() {
    var diff = targetY - currentY;
    if (Math.abs(diff) < 0.5) {
      currentY = targetY;
      scrollToImmediate(Math.round(currentY));
      stopSmoothScrollAnim();
      return;
    }
    currentY += diff * 0.14;
    scrollToImmediate(currentY);
    scrollRaf = window.requestAnimationFrame(stepSmoothScroll);
  }

  function onWheel(event) {
    if (!canUseSmoothScroll()) return;
    if (event.ctrlKey || event.metaKey || event.defaultPrevented) return;

    // Respect horizontally scrolling or nested scrollable containers
    if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;

    var delta = event.deltaY;
    if (event.deltaMode === 1) delta *= 36;
    else if (event.deltaMode === 2) delta *= window.innerHeight * 0.85;

    event.preventDefault();

    if (!isAnimatingScroll) {
      currentY = window.scrollY || 0;
      targetY = currentY;
      isAnimatingScroll = true;
    }

    targetY = clampY(targetY + delta);

    if (!scrollRaf) {
      scrollRaf = window.requestAnimationFrame(stepSmoothScroll);
    }
  }

  function onNativeScrollSync() {
    if (!isAnimatingScroll) {
      currentY = window.scrollY || 0;
      targetY = currentY;
    }
  }

  function onKeyInterrupt() {
    stopSmoothScrollAnim();
    currentY = window.scrollY || 0;
    targetY = currentY;
  }

  function syncSmoothScroll() {
    var shouldAttach =
      canUseSmoothScroll() && (!finePointerQuery || finePointerQuery.matches);

    if (shouldAttach && !wheelAttached) {
      wheelAttached = true;
      currentY = window.scrollY || 0;
      targetY = currentY;
      window.addEventListener('wheel', onWheel, { passive: false });
      window.addEventListener('scroll', onNativeScrollSync, { passive: true });
      window.addEventListener('keydown', onKeyInterrupt, { passive: true });
      window.addEventListener('resize', onKeyInterrupt, { passive: true });
    } else if (!shouldAttach && wheelAttached) {
      wheelAttached = false;
      stopSmoothScrollAnim();
      window.removeEventListener('wheel', onWheel);
      window.removeEventListener('scroll', onNativeScrollSync);
      window.removeEventListener('keydown', onKeyInterrupt);
      window.removeEventListener('resize', onKeyInterrupt);
    }
  }

  function animateToY(destY, duration) {
    stopSmoothScrollAnim();
    var startY = window.scrollY || 0;
    var endY = clampY(destY);
    var dist = endY - startY;
    if (Math.abs(dist) < 2) return;

    var startTime = performance.now();
    isAnimatingScroll = true;

    function tick(now) {
      var t = Math.min(1, (now - startTime) / duration);
      var eased = 1 - Math.pow(1 - t, 3);
      currentY = startY + dist * eased;
      targetY = currentY;
      scrollToImmediate(currentY);
      if (t < 1) {
        scrollRaf = window.requestAnimationFrame(tick);
      } else {
        targetY = endY;
        currentY = endY;
        stopSmoothScrollAnim();
      }
    }

    scrollRaf = window.requestAnimationFrame(tick);
  }

  function initAnchorSmoothScroll() {
    document.addEventListener('click', function (event) {
      var link = event.target && event.target.closest ? event.target.closest('a[href^="#"]') : null;
      if (!link) return;
      var hash = link.getAttribute('href');
      if (!hash || hash === '#') return;
      var target = document.getElementById(hash.slice(1));
      if (!target) return;

      if (!canUseSmoothScroll()) return;

      event.preventDefault();
      var rect = target.getBoundingClientRect();
      var destY = (window.scrollY || 0) + rect.top - 24;
      animateToY(destY, 520);
      if (window.history && window.history.pushState) {
        window.history.pushState(null, '', hash);
      }
    });
  }

  /* ------------------------------------------------------------------------
     One-shot Section Reveals
     ------------------------------------------------------------------------ */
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
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  applyTheme(getInitialTheme(), false, false);
  applyEffectsState(readStoredEffects(), false);

  var themeButtons = document.querySelectorAll('[data-theme-toggle]');
  for (var t = 0; t < themeButtons.length; t++) {
    themeButtons[t].addEventListener('click', function () {
      var next = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(next, true, true);
    });
  }

  var effectButtons = document.querySelectorAll('[data-effects-toggle]');
  for (var i = 0; i < effectButtons.length; i++) {
    effectButtons[i].addEventListener('click', function () {
      var next = root.dataset.effects === 'off' ? 'on' : 'off';
      applyEffectsState(next, true);
    });
  }

  if (finePointerQuery) {
    if (typeof finePointerQuery.addEventListener === 'function') {
      finePointerQuery.addEventListener('change', syncSmoothScroll);
    } else if (typeof finePointerQuery.addListener === 'function') {
      finePointerQuery.addListener(syncSmoothScroll);
    }
  }

  if (reducedMotionQuery) {
    var onMotionChange = function (e) {
      if (e.matches) {
        revealAllImmediately();
      }
      syncSmoothScroll();
    };
    if (typeof reducedMotionQuery.addEventListener === 'function') {
      reducedMotionQuery.addEventListener('change', onMotionChange);
    } else if (typeof reducedMotionQuery.addListener === 'function') {
      reducedMotionQuery.addListener(onMotionChange);
    }
  }

  initAnchorSmoothScroll();
  initRevealObserver();
})();
