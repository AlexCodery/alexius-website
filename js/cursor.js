(function () {
  'use strict';

  if (!window.matchMedia) return;

  var root = document.documentElement;
  var finePointerQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  var reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  var INTERACTIVE_SELECTOR = 'a, button, [role="button"], summary, input, textarea, select, label';
  var GUNS = ['negev', 'ak47', 'awp'];

  var cursorEl = null;
  var active = false;
  var visible = false;
  var rafId = 0;
  var targetX = -100;
  var targetY = -100;
  var pressTimer = 0;

  /* ------------------------------------------------------------------------
     Web Audio API Procedural Sound Engine (Negev, AK-47, AWP + Hitmarker tick)
     Zero external dependencies, works offline & over file:// without CORS.
     ------------------------------------------------------------------------ */
  var audioCtx = null;
  var noiseBuffer = null;
  var masterOut = null;

  function ensureAudio() {
    var AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;

    if (!audioCtx) {
      audioCtx = new AudioCtor();

      var compressor = audioCtx.createDynamicsCompressor();
      compressor.threshold.setValueAtTime(-14, audioCtx.currentTime);
      compressor.knee.setValueAtTime(18, audioCtx.currentTime);
      compressor.ratio.setValueAtTime(6, audioCtx.currentTime);
      compressor.attack.setValueAtTime(0.002, audioCtx.currentTime);
      compressor.release.setValueAtTime(0.12, audioCtx.currentTime);

      var gain = audioCtx.createGain();
      gain.gain.setValueAtTime(0.24, audioCtx.currentTime);

      compressor.connect(gain);
      gain.connect(audioCtx.destination);
      masterOut = compressor;

      var sampleRate = audioCtx.sampleRate;
      var length = Math.floor(sampleRate * 0.65);
      noiseBuffer = audioCtx.createBuffer(1, length, sampleRate);
      var data = noiseBuffer.getChannelData(0);
      for (var i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
    }

    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(function () {});
    }

    return audioCtx;
  }

  function playNoiseBurst(ctx, startTime, duration, filterType, freqStart, freqEnd, q, peakGain) {
    var src = ctx.createBufferSource();
    src.buffer = noiseBuffer;

    var filter = ctx.createBiquadFilter();
    filter.type = filterType;
    filter.Q.setValueAtTime(q, startTime);
    filter.frequency.setValueAtTime(freqStart, startTime);
    if (freqEnd !== freqStart) {
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, freqEnd), startTime + duration);
    }

    var env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.003);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    src.connect(filter);
    filter.connect(env);
    env.connect(masterOut);

    src.start(startTime);
    src.stop(startTime + duration + 0.02);
  }

  function playBodyPunch(ctx, startTime, duration, freqStart, freqEnd, oscType, peakGain) {
    var osc = ctx.createOscillator();
    osc.type = oscType;
    osc.frequency.setValueAtTime(freqStart, startTime);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), startTime + duration);

    var env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(peakGain, startTime + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc.connect(env);
    env.connect(masterOut);

    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  function playHitmarkerTick(ctx, startTime) {
    // Crisp high-frequency FPS hit confirmation tick
    playNoiseBurst(ctx, startTime, 0.026, 'bandpass', 4200, 2800, 3.2, 0.35);
    playBodyPunch(ctx, startTime, 0.022, 1850, 920, 'triangle', 0.14);
  }

  function playNegev(ctx, t) {
    // Negev: tight, rapid metallic LMG crack with snappy clack
    playNoiseBurst(ctx, t, 0.11, 'bandpass', 2400, 950, 1.4, 0.72);
    playNoiseBurst(ctx, t, 0.055, 'highpass', 3200, 1800, 0.9, 0.42);
    playBodyPunch(ctx, t, 0.075, 220, 68, 'sawtooth', 0.36);
    // Metallic belt/bolt clack
    playNoiseBurst(ctx, t + 0.045, 0.04, 'bandpass', 3600, 2100, 2.5, 0.25);
  }

  function playAK47(ctx, t) {
    // AK-47: iconic gritty mid-low bark + sharp crack + metallic action
    playBodyPunch(ctx, t, 0.14, 155, 46, 'triangle', 0.65);
    playNoiseBurst(ctx, t, 0.19, 'bandpass', 1450, 420, 1.0, 0.85);
    playNoiseBurst(ctx, t, 0.09, 'highpass', 2100, 1100, 0.8, 0.38);
    // Crisp bolt snap
    playNoiseBurst(ctx, t + 0.06, 0.045, 'bandpass', 2900, 1600, 2.0, 0.24);
  }

  function playAWP(ctx, t) {
    // AWP: heavy sub-bass sniper boom + wide echoing tail + bolt click
    playBodyPunch(ctx, t, 0.26, 118, 28, 'sine', 0.95);
    playBodyPunch(ctx, t, 0.16, 180, 42, 'triangle', 0.45);
    playNoiseBurst(ctx, t, 0.46, 'lowpass', 2600, 280, 0.7, 0.92);
    playNoiseBurst(ctx, t, 0.12, 'bandpass', 1900, 750, 1.1, 0.55);
    // Distant echo tail
    playNoiseBurst(ctx, t + 0.09, 0.38, 'bandpass', 720, 240, 0.9, 0.32);
    // Subtle bolt-action metallic click
    playNoiseBurst(ctx, t + 0.21, 0.035, 'bandpass', 3400, 2400, 3.0, 0.18);
  }

  function playRandomGunShot() {
    try {
      var ctx = ensureAudio();
      if (!ctx) return;

      var now = ctx.currentTime + 0.002;
      var pick = GUNS[Math.floor(Math.random() * GUNS.length)];

      if (pick === 'negev') {
        playNegev(ctx, now);
      } else if (pick === 'ak47') {
        playAK47(ctx, now);
      } else {
        playAWP(ctx, now);
      }

      playHitmarkerTick(ctx, now + 0.008);
    } catch (e) {
      // Never let audio errors interrupt page interaction.
    }
  }

  /* ------------------------------------------------------------------------
     CS:GO Outlined Crosshair + Iconic Hitmarker
     ------------------------------------------------------------------------ */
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
      '<svg class="fx-cursor-svg" viewBox="0 0 32 32" width="32" height="32" aria-hidden="true">' +
        '<rect class="fx-cs-bar fx-cs-bar--t" x="15" y="4" width="2" height="8" rx="0.4"></rect>' +
        '<rect class="fx-cs-bar fx-cs-bar--b" x="15" y="20" width="2" height="8" rx="0.4"></rect>' +
        '<rect class="fx-cs-bar fx-cs-bar--l" x="4" y="15" width="8" height="2" rx="0.4"></rect>' +
        '<rect class="fx-cs-bar fx-cs-bar--r" x="20" y="15" width="8" height="2" rx="0.4"></rect>' +
        '<rect class="fx-cs-dot" x="15" y="15" width="2" height="2" rx="0.4"></rect>' +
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

  function spawnHitmarker(x, y) {
    var hit = document.createElement('div');
    hit.className = 'fx-hitmarker';
    hit.setAttribute('aria-hidden', 'true');
    hit.style.setProperty('--hx', x + 'px');
    hit.style.setProperty('--hy', y + 'px');
    hit.innerHTML =
      '<svg viewBox="0 0 34 34" width="34" height="34" aria-hidden="true">' +
        '<g class="fx-hitmarker-outline">' +
          '<line x1="6" y1="6" x2="12.5" y2="12.5"></line>' +
          '<line x1="28" y1="6" x2="21.5" y2="12.5"></line>' +
          '<line x1="6" y1="28" x2="12.5" y2="21.5"></line>' +
          '<line x1="28" y1="28" x2="21.5" y2="21.5"></line>' +
        '</g>' +
        '<g class="fx-hitmarker-line">' +
          '<line x1="6" y1="6" x2="12.5" y2="12.5"></line>' +
          '<line x1="28" y1="6" x2="21.5" y2="12.5"></line>' +
          '<line x1="6" y1="28" x2="12.5" y2="21.5"></line>' +
          '<line x1="28" y1="28" x2="21.5" y2="21.5"></line>' +
        '</g>' +
      '</svg>';

    document.body.appendChild(hit);

    var removed = false;
    function cleanup() {
      if (removed) return;
      removed = true;
      if (hit.parentNode) {
        hit.parentNode.removeChild(hit);
      }
    }

    hit.addEventListener('animationend', cleanup, { once: true });
    window.setTimeout(cleanup, 280);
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

    // Do not fire gunshot if clicking the Effects toggle itself
    if (event.target && event.target.closest && event.target.closest('[data-effects-toggle]')) {
      return;
    }

    targetX = event.clientX;
    targetY = event.clientY;
    scheduleRender();

    playRandomGunShot();

    if (reducedMotionQuery.matches) {
      return;
    }

    if (cursorEl) {
      cursorEl.classList.add('is-pressed');
      window.clearTimeout(pressTimer);
      pressTimer = window.setTimeout(function () {
        if (cursorEl) cursorEl.classList.remove('is-pressed');
      }, 105);
    }

    spawnHitmarker(event.clientX, event.clientY);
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
