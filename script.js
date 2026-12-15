(function () {
  'use strict';

  var themeBtn = document.getElementById('theme-toggle');
  var copyBtn = document.getElementById('copy-email');
  var clockEl = document.getElementById('local-time');

  function getTheme() {
    return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
  }

  function applyTheme(next) {
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('theme', next);
    } catch (e) {
      // Ignore storage failures in restricted contexts.
    }
    if (themeBtn) {
      themeBtn.setAttribute('aria-pressed', String(next === 'dark'));
    }
  }

  if (themeBtn) {
    themeBtn.setAttribute('aria-pressed', String(getTheme() === 'dark'));
    themeBtn.addEventListener('click', function () {
      applyTheme(getTheme() === 'dark' ? 'light' : 'dark');
    });
  }

  document.addEventListener('keydown', function (event) {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    var target = event.target;
    if (
      target &&
      (target.tagName === 'INPUT' ||
        target.tagName === 'TEXTAREA' ||
        target.tagName === 'SELECT' ||
        target.isContentEditable)
    ) {
      return;
    }
    if (event.key === 't' || event.key === 'T') {
      applyTheme(getTheme() === 'dark' ? 'light' : 'dark');
    }
  });

  if (copyBtn) {
    var defaultLabel = copyBtn.textContent.trim();
    var resetTimer = null;

    copyBtn.addEventListener('click', function () {
      var email = copyBtn.dataset.email || '';
      if (!email) return;

      var markCopied = function () {
        copyBtn.textContent = 'Copied \u2713';
        copyBtn.classList.add('is-copied');
        clearTimeout(resetTimer);
        resetTimer = setTimeout(function () {
          copyBtn.textContent = defaultLabel;
          copyBtn.classList.remove('is-copied');
        }, 2000);
      };

      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(email).then(markCopied).catch(function () {
          fallbackCopy(email, markCopied);
        });
      } else {
        fallbackCopy(email, markCopied);
      }
    });
  }

  function fallbackCopy(text, onSuccess) {
    try {
      var area = document.createElement('textarea');
      area.value = text;
      area.setAttribute('readonly', '');
      area.style.position = 'fixed';
      area.style.opacity = '0';
      document.body.appendChild(area);
      area.select();
      document.execCommand('copy');
      document.body.removeChild(area);
      onSuccess();
    } catch (e) {
      // Ignore if clipboard is unavailable.
    }
  }

  function updateClock() {
    if (!clockEl) return;
    try {
      var formatted = new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Asia/Jakarta',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false
      }).format(new Date());
      clockEl.textContent = formatted + ' WIB';
    } catch (e) {
      clockEl.textContent = 'UTC+7';
    }
  }

  updateClock();
  setInterval(updateClock, 1000);
})();
