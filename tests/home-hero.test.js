const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const script = fs.readFileSync(path.join(__dirname, '../src/home-hero.js'), 'utf8');

test('switches the header back after scrolling beyond the hero', () => {
  const classes = new Set();
  const listeners = {};
  let heroBottom = 600;
  const elements = {
    '.home-page main > .hero': { getBoundingClientRect: () => ({ bottom: heroBottom }) },
    '.site-header': {},
    '.header-inner': { getBoundingClientRect: () => ({ bottom: 68 }) },
  };
  const document = {
    querySelector: (selector) => elements[selector],
    body: {
      classList: {
        add: (name) => classes.add(name),
        toggle: (name, enabled) => enabled ? classes.add(name) : classes.delete(name),
      },
    },
  };
  const window = { addEventListener: (name, callback) => { listeners[name] = callback; } };
  vm.runInNewContext(script, { document, window });

  assert.ok(classes.has('home-hero-enabled'));
  assert.ok(classes.has('hero-header'));
  heroBottom = 68;
  listeners.scroll();
  assert.equal(classes.has('hero-header'), false);
  heroBottom = 500;
  listeners.resize();
  assert.ok(classes.has('hero-header'));
});
