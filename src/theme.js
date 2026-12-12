(function () {
  'use strict';

  var key = 'livlocal-theme';
  var systemQuery = '(prefers-color-scheme: dark)';
  var system = window.matchMedia(systemQuery);
  var stylesheet = document.getElementById('dark-theme');
  var preference = null;

  try {
    var saved = window.localStorage.getItem(key);
    if (saved === 'light' || saved === 'dark') preference = saved;
  } catch (error) {
    console.warn('Theme preference is unavailable:', error);
  }

  function applyTheme() {
    var dark = preference ? preference === 'dark' : system.matches;
    var media = preference ? (dark ? 'all' : 'not all') : systemQuery;
    stylesheet.media = media;
    document.querySelectorAll('[data-dark-logo]').forEach(function (source) {
      source.media = media;
    });
    document.querySelectorAll('[data-theme-choice]').forEach(function (button) {
      button.setAttribute('aria-pressed', String(button.dataset.themeChoice === (dark ? 'dark' : 'light')));
    });
  }

  applyTheme();
  document.addEventListener('DOMContentLoaded', function () {
    var controls = document.querySelector('[data-theme-switch]');
    if (!controls) return;
    controls.hidden = false;
    controls.addEventListener('click', function (event) {
      var button = event.target.closest('[data-theme-choice]');
      if (!button) return;
      preference = button.dataset.themeChoice;
      try {
        window.localStorage.setItem(key, preference);
      } catch (error) {
        console.warn('Theme preference could not be saved:', error);
      }
      applyTheme();
    });
    applyTheme();
  });
  system.addEventListener('change', function () {
    if (!preference) applyTheme();
  });
  window.addEventListener('storage', function (event) {
    if (event.key !== key) return;
    preference = event.newValue === 'light' || event.newValue === 'dark' ? event.newValue : null;
    applyTheme();
  });
}());
