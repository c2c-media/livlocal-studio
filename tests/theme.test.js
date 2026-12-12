const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../src/theme.js'), 'utf8');

function setup({ saved = null, systemDark = false, blocked = false } = {}) {
  const documentEvents = {};
  const windowEvents = {};
  const systemEvents = {};
  const stylesheet = { media: '' };
  const sources = [{ media: '' }, { media: '' }];
  const buttons = ['light', 'dark'].map((themeChoice) => ({
    dataset: { themeChoice },
    setAttribute(name, value) { this[name] = value; },
  }));
  let click;
  const controls = { hidden: true, addEventListener(name, fn) { click = fn; } };
  const system = {
    matches: systemDark,
    addEventListener(name, fn) { systemEvents[name] = fn; },
  };
  const storage = {
    getItem() {
      if (blocked) throw new Error('Storage unavailable');
      return saved;
    },
    setItem(key, value) {
      if (blocked) throw new Error('Storage unavailable');
      saved = value;
    },
  };
  const document = {
    getElementById() { return stylesheet; },
    querySelector() { return controls; },
    querySelectorAll(selector) { return selector === '[data-dark-logo]' ? sources : buttons; },
    addEventListener(name, fn) { documentEvents[name] = fn; },
  };
  const window = {
    localStorage: storage,
    matchMedia() { return system; },
    addEventListener(name, fn) { windowEvents[name] = fn; },
  };
  vm.runInNewContext(script, { document, window, console: { warn() {} } });
  documentEvents.DOMContentLoaded();
  return {
    stylesheet, sources, buttons, controls, system, systemEvents, windowEvents,
    choose(theme) {
      click({ target: { closest() { return buttons.find((button) => button.dataset.themeChoice === theme); } } });
    },
    saved() { return saved; },
  };
}

test('follows the system until a choice is made and preserves the choice', () => {
  const app = setup({ systemDark: true });
  assert.equal(app.stylesheet.media, '(prefers-color-scheme: dark)');
  assert.equal(app.buttons[1]['aria-pressed'], 'true');
  app.choose('light');
  assert.equal(app.stylesheet.media, 'not all');
  assert.ok(app.sources.every((source) => source.media === 'not all'));
  assert.equal(app.saved(), 'light');
  app.system.matches = false;
  app.systemEvents.change();
  assert.equal(app.stylesheet.media, 'not all');
  assert.equal(setup({ saved: app.saved(), systemDark: true }).stylesheet.media, 'not all');
});

test('updates other tabs and works when storage is unavailable', () => {
  const app = setup({ saved: 'dark' });
  assert.equal(app.stylesheet.media, 'all');
  app.windowEvents.storage({ key: 'livlocal-theme', newValue: 'light' });
  assert.equal(app.stylesheet.media, 'not all');
  assert.ok(app.sources.every((source) => source.media === 'not all'));

  const blocked = setup({ blocked: true });
  blocked.choose('dark');
  assert.equal(blocked.stylesheet.media, 'all');
  assert.ok(blocked.sources.every((source) => source.media === 'all'));
  assert.equal(blocked.controls.hidden, false);
});
