/**
 * LivLocal static site generator.
 * Reads content.json and writes the complete site into ./dist.
 * No runtime dependencies. Run: node build.js
 */
const fs = require('fs');
const path = require('path');
const content = require('./content.json');

const ROOT = __dirname;
const DIST = path.join(ROOT, 'dist');
const SITE = content.site;

/* ---------------------------------- helpers --------------------------------- */

const esc = (s) =>
  String(s == null ? '' : s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

/** 4000 -> "$40", 4550 -> "$45.50" */
const money = (cents) => {
  if (cents == null) return '';
  const v = cents / 100;
  return '$' + (Number.isInteger(v) ? String(v) : v.toFixed(2));
};

const productBySlug = (slug) => content.products.find((p) => p.slug === slug);
const productHref = (p) => `/product/${p.slug}.html`;

/** Cart lines show the piece's own photo, so the page carries a slug -> thumb map. */
const cartThumbs = () =>
  content.products.reduce((map, p) => {
    if (p.images && p.images.length) {
      map[p.slug] = photoSet(p.images[0].slug, p.imageDir || '/assets/img/lydia/').thumb;
    }
    return map;
  }, {});
const categoryLabel = (id) =>
  (content.categories.find((c) => c.id === id) || { label: 'Shop' }).label;

const priceFrom = (p) => {
  if (p.price != null) return p.price;
  const size = (p.options || []).find((o) => o.type === 'select');
  if (size) return Math.min(...size.values.map((v) => v.price).filter((n) => n != null));
  return null;
};

/* ----------------------------------- icons ---------------------------------- */

const ICON = {
  bag: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8h12l-1 12H7L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
  scissors: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="6" r="2.4"/><circle cx="6" cy="18" r="2.4"/><path d="M8 7.4 20 18M8 16.6 20 6"/></svg>',
  spool: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M8 4h8v16H8z"/><path d="M6 4h12M6 20h12M8 9h8M8 15h8"/></svg>',
  heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 20s-7-4.4-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.6-7 9-7 9Z"/></svg>',
  instagram:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3.5" y="3.5" width="17" height="17" rx="5"/><circle cx="12" cy="12" r="3.9"/><circle cx="17.1" cy="6.9" r=".9" fill="currentColor" stroke="none"/></svg>',
  tiktok:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M16.6 2h-3v12.4a2.6 2.6 0 1 1-2.2-2.6V8.7a5.8 5.8 0 1 0 5.2 5.8V8.9a6 6 0 0 0 3.4 1.1V7a3.2 3.2 0 0 1-3.4-3.2V2Z"/></svg>',
  facebook:
    '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.2a9.8 9.8 0 0 0-1.5 19.5v-6.9H8v-2.8h2.5V9.8c0-2.5 1.4-3.8 3.6-3.8 1 0 2.1.2 2.1.2v2.3h-1.2c-1.2 0-1.5.7-1.5 1.5v1.8h2.6l-.4 2.8h-2.2v6.9A9.8 9.8 0 0 0 12 2.2Z"/></svg>',
};

/* ---------------------------------- layout ---------------------------------- */

const NAV = [
  { href: '/', label: 'Home' },
  { href: '/shop.html', label: 'Shop' },
  { href: '/about.html', label: 'About' },
  { href: '/faq.html', label: 'FAQ' },
  { href: '/contact.html', label: 'Contact' },
];

/** Self-hosted social icons. Facebook has no page yet, so it stays a placeholder. */
function socialLinks({ className = '', text = false } = {}) {
  const items = [
    { key: 'instagram', label: 'Instagram', icon: ICON.instagram, href: SITE.instagram },
    { key: 'tiktok', label: 'TikTok', icon: ICON.tiktok, href: SITE.tiktok },
    { key: 'facebook', label: 'Facebook', icon: ICON.facebook, href: SITE.facebook },
  ];
  const inner = (s) =>
    `<span class="social-icon">${s.icon}</span>${
      text ? `<span class="social-text">${esc(s.label)}</span>` : ''
    }`;
  return `<ul class="social${className ? ' ' + className : ''}">
      ${items
        .map((s) =>
          s.href
            ? `<li><a class="social-link" href="${esc(s.href)}" target="_blank" rel="noopener" aria-label="${esc(
                s.label
              )}">${inner(s)}</a></li>`
            : `<li><span class="social-link is-placeholder" role="img" aria-label="${esc(
                s.label
              )} page coming soon" title="${esc(s.label)} page coming soon">${inner(s)}</span></li>`
        )
        .join('\n      ')}
    </ul>`;
}

function header(active) {
  const links = NAV.map(
    (n) =>
      `<a class="nav-link${active === n.href ? ' is-active' : ''}" href="${n.href}"${
        active === n.href ? ' aria-current="page"' : ''
      }>${esc(n.label)}</a>`
  ).join('');
  return `<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  <div class="wrap header-inner">
    <a class="brand" href="/" aria-label="${esc(SITE.name)} home">
      <picture class="brand-lockup">
        <source data-dark-logo media="(prefers-color-scheme: dark)" srcset="/assets/lockup-dark.png?v=2">
        <img src="/assets/lockup-light.png" alt="" width="564" height="211">
      </picture>
      ${active === '/' ? '<img class="hero-lockup" src="/assets/lockup-dark.png?v=2" alt="" aria-hidden="true" width="564" height="211">' : ''}
    </a>
    <nav class="site-nav" aria-label="Main">
      ${links}
      <a class="nav-link" href="/cart.html">Cart<span class="cart-count" data-cart-count hidden>0</span></a>
      ${socialLinks({ className: 'social--nav' })}
    </nav>
    <div class="theme-switch" role="group" aria-label="Color theme" data-theme-switch hidden>
      <button type="button" data-theme-choice="light" aria-label="Use light theme" title="Light mode" aria-pressed="false">
        <svg class="theme-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4"></circle>
          <path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path>
        </svg>
      </button>
      <button type="button" data-theme-choice="dark" aria-label="Use dark theme" title="Dark mode" aria-pressed="false">
        <svg class="theme-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20.2 15.3A8.5 8.5 0 0 1 8.7 3.8 8.5 8.5 0 1 0 20.2 15.3Z"></path>
        </svg>
      </button>
    </div>
    <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="mobile-nav" aria-label="Open menu">
      <span></span><span></span><span></span>
    </button>
  </div>
  <div class="mobile-nav" id="mobile-nav" hidden>
    <div class="wrap">
      ${NAV.map((n) => `<a href="${n.href}">${esc(n.label)}</a>`).join('')}
      <a href="/cart.html">Cart</a>
      ${socialLinks({ className: 'social--mobile', text: true })}
    </div>
  </div>
</header>`;
}

function footer() {
  const year = new Date().getFullYear();
  return `<footer class="site-footer">
  <div class="wrap footer-inner">
    <div class="footer-col footer-brand">
      <picture>
        <source data-dark-logo media="(prefers-color-scheme: dark)" srcset="/assets/footer-lockup-dark.png">
        <img class="footer-lockup" src="/assets/footer-lockup-light.png" alt="${esc(SITE.name)}" width="765" height="696">
      </picture>
      <p>${esc(content.copy.tagline)}.</p>
    </div>
    <div class="footer-col">
      <h3>Shop</h3>
      ${content.products.map((p) => `<a href="${productHref(p)}">${esc(p.name)}</a>`).join('')}
      <a href="/shop.html">Everything</a>
    </div>
    <div class="footer-col">
      <h3>Help</h3>
      <a href="/faq.html">FAQ</a>
      <a href="/faq.html#returns">Returns</a>
      <a href="/contact.html">Contact</a>
    </div>
    <div class="footer-col">
      <h3>Follow along</h3>
      ${socialLinks({ className: 'social--footer', text: true })}
    </div>
  </div>
  <div class="wrap footer-base">
    <p>&copy; ${year} ${esc(SITE.name)}. ${esc(SITE.location)}.</p>
    <p class="footer-note">Prices in USD.</p>
  </div>
</footer>`;
}

function layout({
  title,
  description,
  body,
  active = '',
  bodyClass = '',
  image = '',
  imageWidth = 0,
  imageHeight = 0,
}) {
  const fullTitle = title ? `${title} | ${SITE.name}` : `${SITE.name} | ${content.copy.tagline}`;
  const origin = SITE.siteUrl.replace(/\/$/, '');
  const canonical = origin + (active || '/');
  /* A product page shares its own photo. Everything else shares the hero. */
  const ogImage = image ? (image.startsWith('http') ? image : origin + image) : `${origin}/assets/img/hero.jpg`;
  const ogWidth = imageWidth || 1376;
  const ogHeight = imageHeight || 768;
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(fullTitle)}</title>
<meta name="description" content="${esc(description || content.copy.heroSub)}">
<link rel="canonical" href="${esc(canonical)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:title" content="${esc(fullTitle)}">
<meta property="og:description" content="${esc(description || content.copy.heroSub)}">
<meta property="og:url" content="${esc(canonical)}">
<meta property="og:image" content="${esc(ogImage)}">
<meta property="og:image:width" content="${ogWidth}">
<meta property="og:image:height" content="${ogHeight}">
<meta property="og:image:alt" content="${esc(fullTitle)}">
<meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#9C4A32">
<link rel="icon" href="/assets/favicon.png?v=2" type="image/png" sizes="48x48">
<link rel="apple-touch-icon" href="/assets/apple-touch-icon.png?v=2" sizes="180x180">
<link rel="stylesheet" href="/styles.css?v=brand-2">
<link rel="stylesheet" href="/dark.css?v=brand-2" id="dark-theme" media="(prefers-color-scheme: dark)">
<script src="/theme.js?v=brand-2"></script>
<script type="application/ld+json">${JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'LocalBusiness',
    name: SITE.name,
    description: content.copy.heroSub,
    email: SITE.contactEmail,
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Southeast Iowa',
      addressRegion: 'IA',
      addressCountry: 'US',
    },
    url: SITE.siteUrl,
  }).replace(/</g, '\\u003c')}</script>
${analyticsTag()}
</head>
<body class="${esc(bodyClass)}">
${header(active)}
<main id="main">
${body}
</main>
${footer()}
<script src="/main.js" defer></script>
${active === '/' ? '<script src="/home-hero.js" defer></script>' : ''}
</body>
</html>`;
}

/* ------------------------------ shared fragments ---------------------------- */

/* --------------------------- product photography --------------------------- */

/** File paths for one square product photo in assets/img/lydia. */
function photoSet(slug, dir = '/assets/img/lydia/') {
  return {
    jpg: `${dir}${slug}.jpg`,
    jpg550: `${dir}${slug}-550.jpg`,
    webp: `${dir}${slug}.webp`,
    webp550: `${dir}${slug}-550.webp`,
    thumb: `${dir}${slug}-thumb.jpg`,
  };
}

/** Square gallery when a product has photos, otherwise the drawn fabric tile. */
function productMedia(p) {
  const images = p.images || [];
  if (!images.length) {
    return `<div class="product-media">
        ${tile(p, 'tile--lg')}
        <p class="media-note">Product photo coming soon. Every piece is made to order, so your fabric pairing is the real thing.</p>
      </div>`;
  }
  const dir = p.imageDir || '/assets/img/lydia/';
  const first = images[0];
  const set = photoSet(first.slug, dir);
  const sizes = '(min-width: 900px) 540px, 92vw';
  const payload = images.map((im) => ({
    slug: im.slug,
    alt: im.alt,
    caption: im.caption,
    kind: im.kind || 'preview',
  }));
  return `<div class="product-media">
      <div class="gallery" data-gallery data-image-dir="${esc(dir)}" data-pairs="${esc(JSON.stringify(p.imagePairs || []))}" data-images="${esc(JSON.stringify(payload))}">
        <div class="gallery-frame">
        <figure class="gallery-stage" data-gallery-stage role="group" aria-roledescription="carousel" aria-label="Product photos" tabindex="0">
          <picture>
            <source data-gallery-webp type="image/webp" srcset="${esc(set.webp550)} 550w, ${esc(set.webp)} 1100w" sizes="${sizes}">
            <img data-gallery-main class="gallery-main" src="${esc(set.jpg550)}" srcset="${esc(set.jpg550)} 550w, ${esc(set.jpg)} 1100w" sizes="${sizes}" width="1100" height="1100" alt="${esc(first.alt)}" decoding="async" draggable="false">
          </picture>
          ${
            images.length > 1
              ? `<button type="button" class="gallery-nav gallery-nav--prev" data-gallery-prev aria-label="Previous photo"><span aria-hidden="true">&#8249;</span></button>
          <button type="button" class="gallery-nav gallery-nav--next" data-gallery-next aria-label="Next photo"><span aria-hidden="true">&#8250;</span></button>
          <p class="gallery-count" data-gallery-count aria-live="polite" aria-atomic="true">1 / ${images.length}</p>`
              : ''
          }
        </figure>
        <ul class="gallery-thumbs" data-gallery-thumbs>
          ${images
            .map(
              (im, i) =>
                `<li><button type="button" class="gallery-thumb${
                  i === 0 ? ' is-active' : ''
                }" data-gallery-index="${i}" aria-pressed="${
                  i === 0
                }" aria-label="Show photo ${i + 1} of ${images.length}: ${esc(
                  im.alt
                )}"><img src="${esc(photoSet(im.slug, dir).thumb)}" alt="" width="240" height="240" loading="lazy" decoding="async"></button></li>`
            )
            .join('')}
        </ul>
        </div>
        <div class="gallery-meta">
          <p class="gallery-status" data-gallery-status role="status" aria-live="polite" hidden></p>
        </div>
      </div>
    </div>`;
}

/** CSS-drawn fabric tile used until real product photos exist. */
function tile(p, size = '') {
  const tint = { 'kids-clothing': 'clay', bags: 'sage', 'bible-bags': 'gold' }[p.category] || 'clay';
  return `<div class="tile tile--${tint} ${size}" aria-hidden="true">
      <span class="tile-weave"></span>
    </div>`;
}

function productCard(p) {
  const from = priceFrom(p);
  return `<article class="card">
    <a class="card-media" href="${productHref(p)}" aria-label="${esc(p.name)}">
      ${
        (p.images || []).length
          ? `<img class="card-img" src="${esc(
              photoSet(p.images[0].slug, p.imageDir).jpg550
            )}" alt="${esc(p.images[0].alt)}" width="550" height="550" loading="lazy" decoding="async">`
          : tile(p)
      }
    </a>
    <div class="card-body">
      <p class="card-cat">${esc(categoryLabel(p.category))}</p>
      <h3 class="card-title"><a href="${productHref(p)}">${esc(p.name)}</a></h3>
      <p class="card-price">${from != null ? `From ${money(from)}` : esc(p.priceLabel)}</p>
    </div>
  </article>`;
}

/* ------------------------ fabric picker (product pages) --------------------- */

/** Grid names stay to three words; the full name lives in the slot and magnifier. */
function shortFabricName(name) {
  let base = name;
  for (const tail of [' Cotton Calico Fabric', ' Cotton Fabric', ' Fabric']) {
    if (base.endsWith(tail)) {
      base = base.slice(0, -tail.length);
      break;
    }
  }
  const tokens = base.split(' ');
  const out = [];
  let words = 0;
  for (const token of tokens) {
    if (token === '&') {
      if (words) out.push(token);
      continue;
    }
    if (words === 3) break;
    out.push(token);
    words += 1;
  }
  while (out.length && out[out.length - 1] === '&') out.pop();
  const text = out.join(' ');
  return out.length < tokens.length ? `${text}\u2026` : text;
}

const PATTERN_ORDER = ['Solid', 'Check & gingham', 'Plaid', 'Stripes', 'Floral', 'Novelty'];
const COLOR_ORDER = ['Light', 'Dark', 'Blue', 'Green', 'Orange', 'Pink', 'Purple', 'Red', 'Yellow'];

/** Colour and pattern chips, counted from the library and shown in a fixed order. */
function pickerRows(fabrics) {
  const colors = new Map();
  const patterns = new Map();
  fabrics.forEach((f) => {
    (f.colors || []).forEach((c) => colors.set(c, (colors.get(c) || 0) + 1));
    if (f.pattern) patterns.set(f.pattern, (patterns.get(f.pattern) || 0) + 1);
  });
  return {
    colors,
    patterns,
    colorOrder: COLOR_ORDER.filter((c) => colors.has(c)),
    patternOrder: PATTERN_ORDER.filter((p) => patterns.has(p))
  };
}

function chipRow(values, counts, allLabel) {
  return [
    `<button type="button" class="filter is-active" data-value="" aria-pressed="true">${esc(allLabel)}</button>`,
    ...values.map(
      (v) =>
        `<button type="button" class="filter" data-value="${esc(v)}" aria-pressed="false">${esc(
          v
        )} (${counts.get(v)})</button>`
    )
  ].join('');
}

function fabricTile(f) {
  return `<div class="swatch" data-id="${esc(f.id)}" data-name="${esc(f.name)}" data-hex="${esc(
    f.hex
  )}"${f.sku ? ` data-sku="${esc(f.sku)}"` : ''}${
    f.colors && f.colors.length ? ` data-colors="${esc(f.colors.join('|'))}"` : ''
  }${f.pattern ? ` data-pattern="${esc(f.pattern)}"` : ''}${
    f.image ? ` data-image="${esc(f.image)}"` : ''
  }>
      <button type="button" class="swatch-pick" aria-pressed="false" aria-label="Use ${esc(
        f.name
      )}">
        <span class="swatch-chip" style="--chip:${esc(f.hex)};${
          f.image ? `--chip-image:url('${esc(f.image)}')` : ''
        }" aria-hidden="true"></span>
        <span class="swatch-name">${esc(shortFabricName(f.name))}</span>
      </button>
      ${
        f.image
          ? `<button type="button" class="swatch-zoom" data-zoom aria-label="Preview the ${esc(
              f.name
            )}"><span aria-hidden="true">&#8981;</span></button>`
          : ''
      }
    </div>`;
}

/** Two pinned slots plus one panel, shared by every fabric option on the page. */
function fabricPicker(swatchOpts, fabrics) {
  const rows = pickerRows(fabrics);
  const slots = swatchOpts
    .map((opt, i) => {
      const label = opt.slotLabel || opt.label.replace(/\s*fabric$/i, '');
      return `    <button type="button" class="slot${i === 0 ? ' is-active' : ''}" data-slot="${esc(
        opt.key
      )}"${opt.help ? ` data-help="${esc(opt.help)}"` : ''} aria-pressed="${
        i === 0 ? 'true' : 'false'
      }" aria-controls="fabric-picker-panel">
      <span class="slot-chip" data-slot-chip aria-hidden="true"></span>
      <span class="slot-text">
        <span class="slot-label">${esc(label)}</span>
        <span class="slot-name" data-slot-name>Choose a fabric</span>
      </span>
      <span class="slot-change">Change</span>
    </button>`;
    })
    .join('\n');

  const inputs = swatchOpts
    .map(
      (opt) => `  <fieldset class="opt picker-inputs" data-opt="${esc(opt.key)}">
    <legend class="sr-only">${esc(opt.label)}</legend>
    ${fabrics
      .map((f) => `<input type="radio" name="${esc(opt.key)}" value="${esc(f.id)}">`)
      .join('')}
  </fieldset>`
    )
    .join('\n');

  return `<div class="picker" data-picker>
  <div class="picker-slots">
${slots}
  </div>
  <p class="picker-help" data-picker-help></p>
${inputs}
  <section class="picker-panel" id="fabric-picker-panel" aria-label="Fabric picker">
    <button type="button" class="picker-toggle" data-filter-toggle aria-expanded="true" aria-controls="picker-filters">
      <span data-filter-toggle-text>Hide filters</span>
      <span class="picker-toggle-caret" aria-hidden="true"></span>
    </button>
    <div class="picker-filters" id="picker-filters" data-filters>
      <label class="sr-only" for="fabric-search">Search fabrics by name, color, or SKU</label>
      <input type="search" class="fabric-search" id="fabric-search" data-search placeholder="Search name, color, or SKU" autocomplete="off">
      <p class="picker-row-label" id="picker-pattern-label">Pattern</p>
      <div class="filters" role="group" aria-labelledby="picker-pattern-label" data-pattern-row>${chipRow(
        rows.patternOrder,
        rows.patterns,
        `All ${fabrics.length}`
      )}</div>
      <p class="picker-row-label" id="picker-color-label">Color</p>
      <div class="filters" role="group" aria-labelledby="picker-color-label" data-color-row>${chipRow(
        rows.colorOrder,
        rows.colors,
        'All colors'
      )}</div>
    </div>
    <p class="picker-row-label">All fabrics</p>
    <div class="swatches" data-grid>
      ${fabrics.map(fabricTile).join('\n      ')}
    </div>
    <p class="picker-empty" data-empty>No fabrics match. Clear the search or choose another color.</p>
    <div class="picker-foot">
      <p class="fabric-status" data-status role="status"></p>
      <button type="button" class="picker-reset" data-reset>Start over</button>
    </div>
  </section>
</div>`;
}

function sizeFieldset(opt) {
  const groups = [...new Set(opt.values.map((v) => v.group).filter(Boolean))];
  const options = groups.length
    ? groups
        .map(
          (g) =>
            `<optgroup label="${esc(g)}">` +
            opt.values
              .filter((v) => v.group === g)
              .map(
                (v) =>
                  `<option value="${esc(v.id)}" data-price="${v.price}">${esc(v.label)} &middot; ${money(v.price)}</option>`
              )
              .join('') +
            `</optgroup>`
        )
        .join('')
    : opt.values
        .map(
          (v) =>
            `<option value="${esc(v.id)}" data-price="${v.price == null ? '' : v.price}">${esc(v.label)}${
              v.price != null ? ` &middot; ${money(v.price)}` : ''
            }</option>`
        )
        .join('');

  return `<div class="opt">
  <label class="opt-label" for="opt-${esc(opt.key)}">${esc(opt.label)}<span class="req" aria-hidden="true">*</span></label>
  ${opt.help ? `<p class="opt-help">${esc(opt.help)}</p>` : ''}
  <div class="select-wrap">
    <select id="opt-${esc(opt.key)}" name="${esc(opt.key)}" required>${options}</select>
  </div>
</div>`;
}

/** The embroidery add-on: one tick box, then the wording field it reveals. */
function embroideryField(opt) {
  const max = opt.maxLength || 30;
  return `<div class="opt opt-embroidery">
  <label class="check-line" for="opt-embroidery">
    <input type="checkbox" id="opt-embroidery" name="embroidery" data-embroidery-toggle data-price="${esc(
      opt.price
    )}" data-max="${esc(max)}">
    <span>${esc(opt.label)} <span class="opt-price">+${money(opt.price)}</span></span>
  </label>
  ${opt.help ? `<p class="opt-help">${esc(opt.help)}</p>` : ''}
  <div class="embroidery-field" data-embroidery-field hidden>
    <label class="opt-label" for="embroidery-text">${esc(opt.fieldLabel)}</label>
    <input type="text" id="embroidery-text" name="embroideryText" maxlength="${esc(
      max
    )}" data-embroidery-text placeholder="A name, initials, or a short word" autocomplete="off">
  </div>
</div>`;
}

/** The size chart supplied by LivLocal, presented with the site's own table. */
function sizeGuideBlock(p) {
  const guide = p.sizeGuide;
  const select = (p.options || []).find((o) => o.type === 'select');
  const labelFor = (id) => {
    const value = select && select.values.find((v) => v.id === id);
    return value ? value.label : id;
  };
  return `<details class="accordion" open>
          <summary>Size guide</summary>
          <p class="size-guide-intro">${esc(guide.intro)}</p>
          <div class="table-scroll">
            <table class="price-table size-table">
              <thead><tr>${guide.columns.map((c) => `<th scope="col">${esc(c)}</th>`).join('')}</tr></thead>
              <tbody>
                ${guide.rows
                  .map(
                    (r) =>
                      `<tr><th scope="row">${esc(labelFor(r.size))}</th>${r.values
                        .map((v) => `<td>${esc(v)}</td>`)
                        .join('')}</tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
          <p class="table-note">${esc(guide.source)}</p>
        </details>`;
}

/* ----------------------------------- pages ---------------------------------- */

function home() {
  const featured = content.products.slice(0, 3);

  const body = `
<section class="hero">
  <div class="hero-media" aria-hidden="true"></div>
  <div class="wrap hero-inner">
    ${content.copy.heroEyebrow ? `<p class="eyebrow">${esc(content.copy.heroEyebrow)}</p>` : ''}
    <h1>${(content.copy.heroHeadlineLines || [content.copy.heroHeadline]).map(esc).join('<br>')}</h1>
    <div class="btn-row">
      <a class="btn btn-primary" href="${esc(content.copy.heroPrimaryCta.href)}">${esc(content.copy.heroPrimaryCta.label)}</a>
    </div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap">
    <div class="section-head">
      <h2>Shop the current pieces</h2>
      <p>Each piece is made to order in the size and fabric pairing you choose.</p>
    </div>
    <div class="grid grid-3">
      ${featured.map(productCard).join('')}
    </div>
    <p class="section-more"><a class="link-arrow" href="/shop.html">See everything in the shop</a></p>
  </div>
</section>

<section class="section">
  <div class="wrap split">
    <div class="split-media">
      <picture>
        <source srcset="/assets/img/olivia.webp" type="image/webp">
        <img src="/assets/img/olivia.jpg" alt="Olivia, the maker behind LivLocal" loading="lazy" width="900" height="900">
      </picture>
    </div>
    <div class="split-copy">
      <h2>${esc(content.copy.aboutTitle)}</h2>
      ${content.copy.aboutBody.map((p) => `<p>${esc(p)}</p>`).join('')}
      <a class="link-arrow" href="/about.html">More about LivLocal</a>
    </div>
  </div>
</section>

<section class="section section-alt" id="made-by-hand">
  <div class="wrap">
    <div class="section-head">
      <h2>Made by hand, one at a time</h2>
      <p>Cut and sewn in the workroom, piece by piece.</p>
    </div>
    <div class="photo-grid">
      <picture>
        <source srcset="/assets/img/bts/rotary-cutter.webp" type="image/webp">
        <img src="/assets/img/bts/rotary-cutter.jpg" alt="A rotary cutter cutting a pattern piece on a mat" loading="lazy" width="1067" height="1600">
      </picture>
      <picture>
        <source srcset="/assets/img/bts/presser-foot.webp" type="image/webp">
        <img src="/assets/img/bts/presser-foot.jpg" alt="Hands guiding quilted fabric under the sewing machine foot" loading="lazy" width="1067" height="1600">
      </picture>
      <picture>
        <source srcset="/assets/img/bts/sewing-machine.webp" type="image/webp">
        <img src="/assets/img/bts/sewing-machine.jpg" alt="Hands sewing fabric at the machine" loading="lazy" width="1067" height="1600">
      </picture>
      <picture>
        <source srcset="/assets/img/bts/serger.webp" type="image/webp">
        <img src="/assets/img/bts/serger.jpg" alt="A serger threaded with four cones of thread" loading="lazy" width="1067" height="1600">
      </picture>
    </div>
  </div>
</section>

</section>`;

  return layout({ title: '', description: content.copy.heroSub, body, active: '/', bodyClass: 'home-page' });
}

function shop() {
  const body = `
<section class="page-head">
  <div class="wrap">
    <p class="eyebrow">The shop</p>
    <h1>Handmade pieces</h1>
    <p class="page-sub">Made to order. Pick your size and your two fabrics on any product page.</p>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div class="filters" role="group" aria-label="Filter by category">
      ${content.categories
        .map(
          (c, i) =>
            `<button class="filter${i === 0 ? ' is-active' : ''}" type="button" data-filter="${esc(c.id)}" aria-pressed="${
              i === 0
            }">${esc(c.label)}</button>`
        )
        .join('')}
    </div>
    <div class="grid grid-3" id="shop-grid">
      ${content.products.map((p) => `<div class="grid-item" data-category="${esc(p.category)}">${productCard(p)}</div>`).join('')}
    </div>
    <p class="shop-empty" id="shop-empty" hidden>Nothing in this category yet. More pieces are on the way.</p>
    <div class="notice">
      <h3>More on the way</h3>
      <p>This is what is ready so far. New pieces get added as they are finished, so check back.</p>
    </div>
  </div>
</section>

<section class="cta-band">
  <div class="wrap cta-inner">
    <div>
      <h2>${esc(content.copy.ctaBandTitle)}</h2>
      <p>${esc(content.copy.ctaBandBody)}</p>
    </div>
    <a class="btn btn-light" href="${esc(content.copy.ctaBandButton.href)}">${esc(content.copy.ctaBandButton.label)}</a>
  </div>
</section>`;
  return layout({
    title: 'Shop',
    description: 'Handmade kids clothes, quilted bags, and Bible bags made to order.',
    body,
    active: '/shop.html',
  });
}

function productPage(p) {
  const from = priceFrom(p);
  const selectOpt = (p.options || []).find((o) => o.type === 'select');
  const swatchOpts = (p.options || []).filter((o) => o.type === 'swatch');
  const embroideryOpt = (p.options || []).find((o) => o.type === 'embroidery');
  const buyable = from != null;

  const body = `
<section class="section product-page">
  <div class="wrap">
    <nav class="crumbs" aria-label="Breadcrumb">
      <a href="/shop.html">Shop</a><span aria-hidden="true">/</span>
      <a href="/shop.html">${esc(categoryLabel(p.category))}</a><span aria-hidden="true">/</span>
      <span aria-current="page">${esc(p.name)}</span>
    </nav>

    <div class="product-layout" data-buy-area>
      ${productMedia(p)}

      <div class="product-head">
        <p class="eyebrow">${esc(categoryLabel(p.category))}</p>
        <h1>${esc(p.name)}</h1>
        <p class="product-price" data-price-display data-base="${buyable ? from : ''}">${
          buyable ? `From ${money(from)}` : esc(p.priceLabel)
        }</p>
        <p class="product-summary">${esc(p.summary)}</p>
      </div>

      <div class="product-buy">
        ${
          buyable
            ? `<form class="buy" data-buy data-slug="${esc(p.slug)}" data-name="${esc(p.name)}" data-base="${from}">
          ${selectOpt ? sizeFieldset(selectOpt) : ''}
          ${embroideryOpt ? embroideryField(embroideryOpt) : ''}
          <div class="buy-row">
            <div class="qty-field">
              <label for="qty">Quantity</label>
              <input id="qty" name="qty" type="number" min="1" max="10" value="1" inputmode="numeric">
            </div>
            <button class="btn btn-primary btn-block" type="submit">Add to cart</button>
          </div>
          <p class="buy-note">Made to order. Ships in about ${esc(SITE.leadTime)}.</p>
          <p class="buy-jump">Make sure to pick your fabric options below! <span class="buy-jump-arrow" aria-hidden="true">&darr;</span></p>
          <p class="form-error" data-buy-error hidden></p>
        </form>`
            : `<div class="quote-box">
          <p><strong>${esc(p.priceLabel)}.</strong> Sizing, hardware, and any personalization get settled first, then we quote it.</p>
          <a class="btn btn-primary btn-block" href="/contact.html?piece=${esc(p.slug)}">Request a quote</a>
        </div>`
        }
      </div>

      ${
        buyable && swatchOpts.length
          ? `<div class="product-picker">
        ${fabricPicker(swatchOpts, content.fabrics)}
      </div>`
          : ''
      }

      <div class="product-more">
        ${p.sizeGuide ? sizeGuideBlock(p) : ''}

        <details class="accordion" open>
          <summary>Details</summary>
          <dl class="spec-list">
            ${p.specs
              .map((s) => `<dt>${esc(s.label)}</dt><dd>${esc(s.value)}</dd>`)
              .join('')}
          </dl>
        </details>
      </div>
    </div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap">
    <div class="section-head"><h2>Keep looking</h2></div>
    <div class="grid grid-3">
      ${content.products
        .filter((x) => x.slug !== p.slug)
        .map(productCard)
        .join('')}
      <article class="card card--quote">
        <div class="card-body">
          <h3 class="card-title">Want something custom?</h3>
          <p>Custom sizes and fabric pairings are possible. Tell us what you are picturing.</p>
          <a class="link-arrow" href="/contact.html">Start a custom order</a>
        </div>
      </article>
    </div>
  </div>
</section>`;

  const sharePhoto =
    p.images && p.images.length ? photoSet(p.images[0].slug, p.imageDir || '/assets/img/lydia/').jpg : '';
  return layout({
    title: p.name,
    description: p.summary,
    body,
    active: productHref(p),
    bodyClass: 'is-product',
    image: sharePhoto,
    imageWidth: sharePhoto ? 1100 : 0,
    imageHeight: sharePhoto ? 1100 : 0,
  });
}

function about() {
  const body = `
<section class="page-head">
  <div class="wrap">
    <p class="eyebrow">About</p>
    <h1>${esc(content.copy.aboutTitle)}</h1>
  </div>
</section>

<section class="section">
  <div class="wrap split split--reverse">
    <div class="split-media">
      <picture>
        <source srcset="/assets/img/olivia.webp" type="image/webp">
        <img src="/assets/img/olivia.jpg" alt="Olivia, the maker behind LivLocal" loading="lazy" width="900" height="900">
      </picture>
    </div>
    <div class="split-copy">
      ${content.copy.aboutBody.map((p) => `<p>${esc(p)}</p>`).join('')}
    </div>
  </div>
</section>
<section class="section">
  <div class="wrap">
    <div class="section-head">
      <h2>From the workroom</h2>
    </div>
    <div class="photo-grid photo-grid--six">
      <picture>
        <source srcset="/assets/img/bts/sewing-machine.webp" type="image/webp">
        <img src="/assets/img/bts/sewing-machine.jpg" alt="Hands sewing fabric at the machine" loading="lazy" width="1067" height="1600">
      </picture>
      <picture>
        <source srcset="/assets/img/bts/at-the-machine.webp" type="image/webp">
        <img src="/assets/img/bts/at-the-machine.jpg" alt="Sewing at the machine in the workroom" loading="lazy" width="1600" height="1067">
      </picture>
      <picture>
        <source srcset="/assets/img/bts/pattern-layout.webp" type="image/webp">
        <img src="/assets/img/bts/pattern-layout.jpg" alt="A pattern piece laid out on checked fabric" loading="lazy" width="1600" height="1067">
      </picture>
      <picture>
        <source srcset="/assets/img/bts/smoothing-pattern.webp" type="image/webp">
        <img src="/assets/img/bts/smoothing-pattern.jpg" alt="A hand smoothing a pattern piece flat" loading="lazy" width="1067" height="1600">
      </picture>
      <picture>
        <source srcset="/assets/img/bts/cut-and-shadow.webp" type="image/webp">
        <img src="/assets/img/bts/cut-and-shadow.jpg" alt="A rotary cutter mid-cut across checked fabric" loading="lazy" width="1067" height="1600">
      </picture>
      <picture>
        <source srcset="/assets/img/bts/pattern-piece.webp" type="image/webp">
        <img src="/assets/img/bts/pattern-piece.jpg" alt="A paper pattern piece pinned to checked fabric" loading="lazy" width="1600" height="1067">
      </picture>
    </div>
  </div>
</section>`;
  return layout({ title: 'About', description: content.copy.aboutBody[0], body, active: '/about.html' });
}

function faq() {
  const body = `
<section class="page-head">
  <div class="wrap">
    <p class="eyebrow">Good to know</p>
    <h1>FAQ</h1>
    <p class="page-sub">Sizes, fabrics, how long things take, shipping, and returns.</p>
  </div>
</section>

<section class="section">
  <div class="wrap narrow">
    <div class="faq-list">
      ${content.faq
        .map(
          (f, i) => `<details class="accordion"${i === 0 ? ' open' : ''} id="${f.q.toLowerCase().includes('return') ? 'returns' : 'faq-' + i}">
        <summary>${esc(f.q)}</summary>
        <p>${esc(f.a)}</p>
      </details>`
        )
        .join('')}
    </div>
  </div>
</section>`;
  return layout({
    title: 'FAQ',
    description: 'Sizing, fabrics, lead times, shipping, and returns for LivLocal handmade pieces.',
    body,
    active: '/faq.html',
  });
}

function contact() {
  const body = `
<section class="page-head">
  <div class="wrap">
    <p class="eyebrow">Contact</p>
    <h1>Tell us what you have in mind</h1>
    <p class="page-sub">Sizing, fabrics, a custom piece, or an order you already placed. Send a note and we&rsquo;ll reply.</p>
  </div>
</section>

<section class="section contact-section">
  <div class="wrap">
    <div class="contact-grid">
      <div class="contact-card">
        <h2>Send us a note</h2>
        <p>Tell us what you need and we&rsquo;ll reply by email.</p>
        <p class="contact-or">Or email <a href="mailto:${esc(SITE.contactEmail)}" id="contact-link">${esc(SITE.contactEmail)}</a></p>
        <form class="contact-form" data-contact-form novalidate>
          <div class="field field--half">
            <label for="contact-name">Your name</label>
            <input type="text" id="contact-name" name="name" autocomplete="name" required>
          </div>
          <div class="field field--half">
            <label for="contact-email">Your email</label>
            <input type="email" id="contact-email" name="email" autocomplete="email" required>
          </div>
          <div class="field">
            <label for="contact-topic">What is this about?</label>
            <select id="contact-topic" name="topic">
              <option value="">Choose one if you like</option>
              <option value="Sizing">Sizing</option>
              <option value="Fabrics">Fabrics</option>
              <option value="Custom piece">Custom piece</option>
              <option value="Existing order">Existing order</option>
              <option value="Something else">Something else</option>
            </select>
          </div>
          <div class="field">
            <label for="contact-message">Message</label>
            <textarea id="contact-message" name="message" rows="6" required></textarea>
            <p class="field-hint">If it is about a piece, include the size and the fabrics you have in mind.</p>
          </div>
          <div class="contact-trap" aria-hidden="true">
            <label for="contact-website">Website</label>
            <input type="text" id="contact-website" name="website" tabindex="-1" autocomplete="off">
          </div>
          <p class="contact-status" data-contact-status role="status" aria-live="polite"></p>
          <button class="btn btn-primary btn-block" type="submit" data-contact-submit>Send</button>
        </form>
      </div>
    </div>
  </div>
</section>`;
  return layout({
    title: 'Contact',
    description: 'Contact LivLocal about sizing, fabrics, a custom piece, or an existing order.',
    body,
    active: '/contact.html',
  });
}

function cart() {
  const body = `
<section class="page-head">
  <div class="wrap">
    <p class="eyebrow">Your order</p>
    <h1>Cart</h1>
  </div>
</section>

<section class="section">
  <div class="wrap">
    <div id="cart-root">
      <div class="cart-empty" id="cart-empty">
        <h2>Your cart is empty</h2>
        <p>Pick a piece, choose your size and two fabrics, and it will show up here.</p>
        <a class="btn btn-primary" href="/shop.html">Go to the shop</a>
      </div>

      <div class="cart-layout" id="cart-filled" hidden>
        <div class="cart-lines">
          <div id="cart-items" data-thumbs="${esc(JSON.stringify(cartThumbs()))}"></div>
        </div>
        <aside class="cart-summary">
          <h2>Summary</h2>
          <dl class="totals">
            <div><dt>Subtotal</dt><dd id="cart-subtotal">$0</dd></div>
            <div><dt>Shipping</dt><dd id="cart-shipping">Calculated at checkout</dd></div>
          </dl>
          <button class="btn btn-primary btn-block" type="button" id="checkout-btn">Checkout</button>
          <p class="buy-note">Shipping and any tax are calculated at checkout. Payment is handled by Square.</p>
          <p class="form-error" id="checkout-error" hidden></p>
          <a class="link-arrow" href="/shop.html">Keep shopping</a>
        </aside>
      </div>
    </div>
  </div>
</section>`;
  return layout({ title: 'Cart', description: 'Review your LivLocal order and check out.', body, active: '/cart.html' });
}

function success() {
  const body = `
<section class="section">
  <div class="wrap narrow center">
    <span class="big-check" aria-hidden="true">${ICON.heart}</span>
    <h1>Thank you</h1>
    <p class="page-sub">Your order is in. Your receipt comes from Square. Your piece is next on the cutting table.</p>
    <div class="notice left">
      <h3>What happens next</h3>
      <ol class="steps steps--tight">
        <li><span class="step-num">1</span><div><h3>Order confirmed</h3><p>A receipt lands in your inbox right away.</p></div></li>
        <li><span class="step-num">2</span><div><h3>Your piece is made</h3><p>Cut, sewn, and finished by hand in about ${esc(SITE.leadTime)}.</p></div></li>
        <li><span class="step-num">3</span><div><h3>It ships</h3><p>We’ll email tracking when your order ships.</p></div></li>
      </ol>
    </div>
    <div class="btn-row center-row">
      <a class="btn btn-primary" href="/shop.html">Back to the shop</a>
      <a class="btn btn-ghost" href="/contact.html">Ask a question</a>
    </div>
  </div>
</section>`;
  return layout({ title: 'Thank you', description: 'Your LivLocal order is confirmed.', body, active: '/success.html' });
}

function cancel() {
  const body = `
<section class="section">
  <div class="wrap narrow center">
    <h1>Checkout canceled</h1>
    <p class="page-sub">Nothing was charged. Your cart is still saved, so you can pick up where you left off.</p>
    <div class="btn-row center-row">
      <a class="btn btn-primary" href="/cart.html">Return to cart</a>
      <a class="btn btn-ghost" href="/shop.html">Keep shopping</a>
    </div>
  </div>
</section>`;
  return layout({ title: 'Checkout canceled', description: 'Your LivLocal checkout was canceled.', body, active: '/cancel.html' });
}

function notFound() {
  const body = `
<section class="section">
  <div class="wrap narrow center">
    <p class="eyebrow">404</p>
    <h1>That page is not here</h1>
    <p class="page-sub">The link may be old, or the piece may have been renamed.</p>
    <div class="btn-row center-row">
      <a class="btn btn-primary" href="/shop.html">Go to the shop</a>
      <a class="btn btn-ghost" href="/">Back home</a>
    </div>
  </div>
</section>`;
  return layout({ title: 'Page not found', description: 'Page not found.', body, active: '' });
}

/* ----------------------------------- write ---------------------------------- */

/**
 * Google Analytics tag. Emitted only when site.analyticsId is set in content.json.
 * The bootstrap lives in /analytics.js rather than an inline script, so the page
 * keeps a script-src policy without 'unsafe-inline'.
 */
function analyticsTag() {
  const id = (SITE.analyticsId || '').trim();
  if (!id) return '';
  return `<script async src="https://www.googletagmanager.com/gtag/js?id=${esc(id)}"></script>
<script src="/analytics.js" defer></script>
`;
}

function write(rel, html) {
  const out = path.join(DIST, rel);
  fs.mkdirSync(path.dirname(out), { recursive: true });
  fs.writeFileSync(out, html);
}

function copyDir(from, to) {
  if (!fs.existsSync(from)) return;
  fs.mkdirSync(to, { recursive: true });
  for (const entry of fs.readdirSync(from, { withFileTypes: true })) {
    if (entry.name.startsWith('_raw-')) continue;
    const src = path.join(from, entry.name);
    const dst = path.join(to, entry.name);
    if (entry.isDirectory()) copyDir(src, dst);
    else fs.copyFileSync(src, dst);
  }
}

function run() {
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  write('index.html', home());
  write('shop.html', shop());
  write('about.html', about());
  write('faq.html', faq());
  write('contact.html', contact());
  write('cart.html', cart());
  write('success.html', success());
  write('cancel.html', cancel());
  write('404.html', notFound());
  content.products.forEach((p) => write(`product/${p.slug}.html`, productPage(p)));

  copyDir(path.join(ROOT, 'src'), DIST);
  copyDir(path.join(ROOT, 'assets'), path.join(DIST, 'assets'));

  // Azure Static Web Apps reads staticwebapp.config.json from the folder it
  // publishes, which is dist/. Keeping it only in the repo root means none of
  // the headers or routes in it ever reach the live site.
  fs.copyFileSync(
    path.join(ROOT, 'staticwebapp.config.json'),
    path.join(DIST, 'staticwebapp.config.json')
  );

  const analyticsId = (SITE.analyticsId || '').trim();
  if (analyticsId) {
    fs.writeFileSync(
      path.join(DIST, 'analytics.js'),
      `/* GENERATED by build.js. Google Analytics bootstrap. */
window.dataLayer = window.dataLayer || [];
function gtag() { dataLayer.push(arguments); }
gtag('js', new Date());
gtag('config', ${JSON.stringify(analyticsId)});
`
    );
  }

  fs.writeFileSync(
    path.join(DIST, 'robots.txt'),
    `User-agent: *\nAllow: /\nDisallow: /cart.html\nDisallow: /success.html\nDisallow: /cancel.html\n\nSitemap: ${SITE.siteUrl.replace(
      /\/$/,
      ''
    )}/sitemap.xml\n`
  );

  const urls = ['/', '/shop.html', '/about.html', '/faq.html', '/contact.html']
    .concat(content.products.map(productHref))
    .map(
      (u) =>
        `  <url><loc>${SITE.siteUrl.replace(/\/$/, '')}${u}</loc><changefreq>weekly</changefreq><priority>${
          u === '/' ? '1.0' : '0.8'
        }</priority></url>`
    )
    .join('\n');
  fs.writeFileSync(
    path.join(DIST, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
  );

  // Server-authoritative catalog for the checkout function.
  const catalog = {};
  content.products.forEach((p) => {
    const size = (p.options || []).find((o) => o.type === 'select');
    catalog[p.slug] = {
      name: p.name,
      base: priceFrom(p),
      sizes: size ? Object.fromEntries(size.values.map((v) => [v.id, v.price])) : {},
      sizeLabels: size ? Object.fromEntries(size.values.map((v) => [v.id, v.label])) : {},
    };

    // The embroidery charge is its own line item, priced here so a tampered cart
    // cannot change it.
    const embroidery = (p.options || []).find((o) => o.type === 'embroidery');
    if (embroidery) {
      catalog[`${p.slug}--embroidery`] = {
        name: `Embroidery for ${p.name}`,
        base: embroidery.price,
        sizes: {},
        sizeLabels: {},
        embroideryAddon: true,
        maxLength: embroidery.maxLength || 30,
      };
    }
  });
  const fabricMap = Object.fromEntries(content.fabrics.map((f) => [f.id, f.name]));
  fs.writeFileSync(
    path.join(ROOT, 'api', '_catalog.js'),
    `// GENERATED by build.js. Do not edit by hand.\nmodule.exports = ${JSON.stringify(
      { catalog, fabricMap, shipping: content.shipping, tax: content.tax, site: { name: SITE.name, contactEmail: SITE.contactEmail } },
      null,
      2
    )};\n`
  );

  const pages = fs.readdirSync(DIST).length;
  console.log(`Built ${content.products.length + 9} pages into dist/ (${pages} top level entries).`);
  console.log('Wrote api/_catalog.js for the checkout function.');
}

run();
