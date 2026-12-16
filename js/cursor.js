(function () {
  'use strict';

  if (!window.matchMedia) return;

  var root = document.documentElement;
  var finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  var reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var INTERACTIVE_SELECTOR = 'a, button, [role="button"], summary, input, textarea, select, label';

  var cursorEl = null;
  var active = false;
  var visible = false;
  var rafId = 0;
  var targetX = -100;
  var targetY = -100;
  var pressTimer = 0;

  function isEffectsEnabled() {
    return root.dataset.effects !== 'off';
  }

  function shouldRunCursor() {
    return finePointerQuery.matches && isEffectsEnabled();
  }

  function createCursorElement() {
    var el = document.createElement('div');
    el.className = 'fx-cursor';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML =
      '<svg class="fx-cursor-svg" viewBox="0 0 28 28" width="28" height="28" aria-hidden="true">' +
        '<circle class="fx-cursor-halo" cx="14" cy="14" r="7.5"></circle>' +
        '<g class="fx-cursor-ticks-halo">' +
          '<line x1="14" y1="2" x2="14" y2="6.5"></line>' +
          '<line x1="14" y1="21.5" x2="14" y2="26"></line>' +
          '<line x1="2" y1="14" x2="6.5" y2="14"></line>' +
          '<line x1="21.5" y1="14" x2="26" y2="14"></line>' +
        '</g>' +
        '<circle class="fx-cursor-ring" cx="14" cy="14" r="7.5"></circle>' +
        '<g class="fx-cursor-ticks">' +
          '<line x1="14" y1="2" x2="14" y2="6.5"></line>' +
          '<line x1="14" y1="21.5" x2="14" y2="26"></line>' +
          '<line x1="2" y1="14" x2="6.5" y2="14"></line>' +
          '<line x1="21.5" y1="14" x2="26" y2="14"></line>' +
        '</g>' +
        '<circle class="fx-cursor-dot" cx="14" cy="14" r="2"></circle>' +
      '</svg>';
    document.body.appendChild(el);
    return el;
  }

  function renderPosition() {
    rafId = 0;
    if (!cursorEl) return;
    cursorEl.style.transform = 'translate3d(' + targetX + 'px, ' + targetY + 'px, 0)';
  }

  function scheduleRender() {
    if (!rafId) {
      rafId = window.requestAnimationFrame(renderPosition);
    }
  }

  function showCursor() {
    if (!cursorEl || visible) return;
    visible = true;
    cursorEl.classList.add('is-visible');
    root.classList.add('has-custom-cursor');
  }

  function hideCursor() {
    if (!visible) return;
    visible = false;
    if (cursorEl) {
      cursorEl.classList.remove('is-visible', 'is-interactive', 'is-pressed');
    }
    root.classList.remove('has-custom-cursor');
  }

  function updateInteractiveState(target) {
    if (!cursorEl) return;
    var isInteractive = !!(
      target &&
      target.nodeType === 1 &&
      typeof target.closest === 'function' &&
      target.closest(INTERACTIVE_SELECTOR)
    );
    cursorEl.classList.toggle('is-interactive', isInteractive);
  }

  function spawnShot(x, y) {
    var shot = document.createElement('div');
    shot.className = 'fx-shot';
    shot.setAttribute('aria-hidden', 'true');
    shot.style.transform = 'translate3d(' + x + 'px, ' + y + 'px, 0)';

    var ring = document.createElement('span');
    ring.className = 'fx-shot-ring';
    var flash = document.createElement('span');
    flash.className = 'fx-shot-flash';

    shot.appendChild(ring);
    shot.appendChild(flash);

    var dirs = ['n', 'e', 's', 'w'];
    for (var i = 0; i < dirs.length; i++) {
      var spark = document.createElement('span');
      spark.className = 'fx-shot-spark fx-shot-spark--' + dirs[i];
      shot.appendChild(spark);
    }

    document.body.appendChild(shot);

    var removed = false;
    function cleanup() {
      if (removed) return;
      removed = true;
      if (shot.parentNode) {
        shot.parentNode.removeChild(shot);
      }
    }

    ring.addEventListener('animationend', cleanup, { once: true });
    window.setTimeout(cleanup, 320);
  }

  function onPointerMove(event) {
    if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') {
      hideCursor();
      return;
    }
    targetX = event.clientX;
    targetY = event.clientY;
    showCursor();
    updateInteractiveState(event.target);
    scheduleRender();
  }

  function onPointerDown(event) {
    if (!active || event.button !== 0) return;
    if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') {
      return;
    }

    targetX = event.clientX;
    targetY = event.clientY;
    scheduleRender();

    if (reducedMotionQuery.matches) {
      return;
    }

    if (cursorEl) {
      cursorEl.classList.add('is-pressed');
      window.clearTimeout(pressTimer);
      pressTimer = window.setTimeout(function () {
        if (cursorEl) cursorEl.classList.remove('is-pressed');
      }, 110);
    }

    spawnShot(event.clientX, event.clientY);
  }

  function onPointerOut(event) {
    if (!event.relatedTarget && !event.toElement) {
      hideCursor();
    }
  }

  function enable() {
    if (active) return;
    active = true;
    if (!cursorEl) {
      cursorEl = createCursorElement();
    }
    document.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    document.addEventListener('pointerout', onPointerOut, { passive: true });
    window.addEventListener('blur', hideCursor);
  }

  function disable() {
    if (!active) return;
    active = false;
    hideCursor();
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    window.clearTimeout(pressTimer);
    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerdown', onPointerDown);
    document.removeEventListener('pointerout', onPointerOut);
    window.removeEventListener('blur', hideCursor);
  }

  function syncState() {
    if (shouldRunCursor()) {
      enable();
    } else {
      disable();
    }
  }

  if (typeof finePointerQuery.addEventListener === 'function') {
    finePointerQuery.addEventListener('change', syncState);
  } else if (typeof finePointerQuery.addListener === 'function') {
    finePointerQuery.addListener(syncState);
  }

  window.addEventListener('alexius:effects-change', syncState);
  syncState();
})();
