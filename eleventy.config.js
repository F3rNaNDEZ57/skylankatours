import fs from 'node:fs';
import path from 'node:path';
import Image from '@11ty/eleventy-img';
import { HtmlBasePlugin } from '@11ty/eleventy';

// ---------------------------------------------------------------------------
// Settings from the environment
// ---------------------------------------------------------------------------
const CONTENT_DIR = process.env.CONTENT_DIR || 'content';
const OUTPUT_DIR = process.env.OUTPUT_DIR || '_site';
const INPUT_DIR = 'src';

// "/skylankatours", "skylankatours/" or "" all become "/skylankatours/" or "/".
function normalizePrefix(value) {
  let p = String(value || '/').trim();
  if (!p.startsWith('/')) p = '/' + p;
  if (!p.endsWith('/')) p += '/';
  return p.replace(/\/{2,}/g, '/');
}
const PATH_PREFIX = normalizePrefix(process.env.PATH_PREFIX);

// ---------------------------------------------------------------------------
// Reading the CMS content (JSON files in /content)
// ---------------------------------------------------------------------------
function readJson(file) {
  try {
    return JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    console.warn(`[content] Could not read ${file}: ${err.message}`);
    return null;
  }
}

function readFolder(name) {
  const dir = path.join(CONTENT_DIR, name);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .sort()
    .map((f) => readJson(path.join(dir, f)))
    .filter((item) => item && typeof item === 'object' && !Array.isArray(item));
}

const text = (v) => (v === undefined || v === null ? '' : String(v));
const num = (v, fallback) => {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
};
const byOrderThen = (field) => (a, b) =>
  a.order - b.order || text(a[field]).localeCompare(text(b[field]));

// 94766557391 -> "076 65 57 391" (Sri Lankan mobile). Anything else -> "+digits".
function whatsappDisplay(digits) {
  const d = text(digits).replace(/\D/g, '');
  if (/^94\d{9}$/.test(d)) {
    const local = '0' + d.slice(2);
    return `${local.slice(0, 3)} ${local.slice(3, 5)} ${local.slice(5, 7)} ${local.slice(7)}`;
  }
  return d ? '+' + d : '';
}

function loadSettings() {
  const raw = readJson(path.join(CONTENT_DIR, 'settings.json')) || {};
  const phones = (Array.isArray(raw.phones) ? raw.phones : [])
    .filter((p) => p && text(p.number).trim())
    .map((p) => ({
      label: text(p.label).trim(),
      number: text(p.number).trim(),
      tel: 'tel:' + text(p.number).replace(/[^\d+]/g, ''),
    }));
  const whatsapp = text(raw.whatsapp).replace(/\D/g, '');
  return {
    businessName: text(raw.businessName),
    registrationNo: text(raw.registrationNo),
    address: text(raw.address),
    phones,
    // The phone used for the "Call" button in the mobile menu.
    callPhone: phones.find((p) => /mobile/i.test(p.label)) || phones[0] || null,
    whatsapp,
    whatsappDisplay: whatsappDisplay(whatsapp),
    email: text(raw.email),
    googleReviewUrl: text(raw.googleReviewUrl).trim(),
    socials: (Array.isArray(raw.socials) ? raw.socials : [])
      .filter((s) => s && text(s.url).trim())
      .map((s) => ({ platform: text(s.platform), url: text(s.url).trim() })),
  };
}

function loadFares() {
  const raw = readJson(path.join(CONTENT_DIR, 'fares.json')) || {};
  return {
    currency: text(raw.currency) || 'Rs.',
    rates: (Array.isArray(raw.rates) ? raw.rates : [])
      .filter((r) => r && text(r.label))
      .map((r) => ({ label: text(r.label), ratePerKm: num(r.ratePerKm, 0) })),
    routes: (Array.isArray(raw.routes) ? raw.routes : [])
      .filter((r) => r && text(r.name))
      .map((r) => ({ name: text(r.name), km: num(r.km, 0), emoji: text(r.emoji) })),
    note: text(raw.note),
  };
}

function loadVehicles() {
  return readFolder('vehicles')
    .filter((v) => v.published === true)
    .map((v) => ({
      name: text(v.name),
      subtitle: text(v.subtitle),
      category: ['car', 'van', 'bus'].includes(v.category) ? v.category : 'car',
      badge: text(v.badge),
      badgeColor: text(v.badgeColor),
      seats: text(v.seats),
      image: text(v.image),
      features: (Array.isArray(v.features) ? v.features : [])
        .filter((f) => f && text(f.text))
        .map((f) => ({ icon: text(f.icon), text: text(f.text) })),
      buttonText: text(v.buttonText) || 'Book Now',
      order: num(v.order, 999),
      // The text shown in the booking drop-downs, e.g. "Toyota KDH Tourist Van (6 – 14 Seats)".
      bookingLabel: text(v.seats) ? `${text(v.name)} (${text(v.seats)})` : text(v.name),
    }))
    .sort(byOrderThen('name'));
}

function loadTours() {
  return readFolder('tours')
    .filter((t) => t.published === true)
    .map((t) => ({
      title: text(t.title),
      image: text(t.image),
      duration: text(t.duration),
      badge: text(t.badge),
      badgeColor: text(t.badgeColor),
      summary: text(t.summary),
      highlights: (Array.isArray(t.highlights) ? t.highlights : []).map(text).filter(Boolean),
      highlightIcon: text(t.highlightIcon),
      price: text(t.price).trim(),
      order: num(t.order, 999),
    }))
    .sort(byOrderThen('title'));
}

function loadReviews() {
  return readFolder('reviews')
    .filter((r) => r.published === true)
    .map((r) => ({
      name: text(r.name),
      country: text(r.country),
      rating: Math.min(5, Math.max(1, Math.round(num(r.rating, 5)))),
      date: text(r.date).slice(0, 10),
      text: text(r.text),
      photo: text(r.photo),
      video: text(r.video),
      source: text(r.source),
    }))
    .sort((a, b) => b.date.localeCompare(a.date) || a.name.localeCompare(b.name));
}

function loadReviewStats() {
  const reviews = loadReviews();
  const count = reviews.length;
  const average = count
    ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / count) * 10) / 10
    : 0;
  return { count, average };
}

// ---------------------------------------------------------------------------
// Helpers for filters and shortcodes
// ---------------------------------------------------------------------------
function escapeHtml(value) {
  return text(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const YT_ID = /^[A-Za-z0-9_-]{11}$/;

// Returns { id, short } for the YouTube link forms we support, otherwise null.
function parseYoutube(link) {
  let raw = text(link).trim();
  if (!raw) return null;
  if (!/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) raw = 'https://' + raw;
  let url;
  try {
    url = new URL(raw);
  } catch {
    return null;
  }
  if (!['http:', 'https:'].includes(url.protocol)) return null;
  const host = url.hostname.toLowerCase().replace(/^(www|m)\./, '');
  let id = '';
  let short = false;
  if (host === 'youtu.be') {
    id = url.pathname.split('/')[1] || '';
  } else if (host === 'youtube.com') {
    if (url.pathname === '/watch') {
      id = url.searchParams.get('v') || '';
    } else if (url.pathname.startsWith('/shorts/')) {
      id = url.pathname.split('/')[2] || '';
      short = true;
    }
  }
  return YT_ID.test(id) ? { id, short } : null;
}

function isLocalImage(src) {
  return /^\/images\//.test(src);
}

export default function (eleventyConfig) {
  eleventyConfig.setNunjucksEnvironmentOptions({ autoescape: true });
  eleventyConfig.addPlugin(HtmlBasePlugin);

  // --- Content (re-read on every build) -----------------------------------
  eleventyConfig.addGlobalData('settings', () => loadSettings());
  eleventyConfig.addGlobalData('fares', () => loadFares());
  eleventyConfig.addGlobalData('vehicles', () => loadVehicles());
  eleventyConfig.addGlobalData('tours', () => loadTours());
  eleventyConfig.addGlobalData('reviews', () => loadReviews());
  eleventyConfig.addGlobalData('reviewStats', () => loadReviewStats());
  // { car: true, bus: true } - which fleet filter buttons are worth showing.
  eleventyConfig.addGlobalData('fleetCategoriesInUse', () => {
    const used = {};
    for (const v of loadVehicles()) used[v.category] = true;
    return used;
  });
  eleventyConfig.addWatchTarget(CONTENT_DIR);

  // --- Filters --------------------------------------------------------------
  // JSON for an inline <script>. "<" is escaped so "</script>" can never appear.
  eleventyConfig.addFilter('jsonScript', (value) =>
    JSON.stringify(value).replace(/</g, '\\u003c').replace(new RegExp(String.fromCharCode(0x2028), 'g'), '\\u2028').replace(new RegExp(String.fromCharCode(0x2029), 'g'), '\\u2029')
  );
  eleventyConfig.addFilter('youtubeId', (link) => (parseYoutube(link) || {}).id || '');
  eleventyConfig.addFilter('youtubeIsShort', (link) => Boolean((parseYoutube(link) || {}).short));
  // "2026-11-20" -> "November 2026"
  eleventyConfig.addFilter('monthYear', (date) => {
    const d = new Date(text(date).slice(0, 10) + 'T00:00:00Z');
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('en-US', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  });
  // Only allow normal web links in href attributes (blocks "javascript:" etc.).
  eleventyConfig.addFilter('safeUrl', (value) => {
    const v = text(value).trim();
    return /^https?:\/\//i.test(v) ? v : '';
  });
  eleventyConfig.addFilter('formatNumber', (value) => Number(value).toLocaleString('en-US'));
  // First vehicle of a category (e.g. "car"), or null.
  eleventyConfig.addFilter('firstOfCategory', (list, category) =>
    (Array.isArray(list) ? list : []).find((v) => v.category === category) || null
  );

  // --- Images ---------------------------------------------------------------
  // {% image src, alt, class, sizes, fallbackUrl %}
  //  - /images/... files: resized webp + jpeg inside a <picture>
  //  - http(s) links: plain <img>, nothing is downloaded
  //  - a missing file: warning + plain <img>, the build keeps going
  eleventyConfig.addAsyncShortcode('image', async function (src, alt = '', cls = '', sizes = '100vw', fallback = '') {
    src = text(src).trim();
    const attrs = {
      alt: text(alt),
      loading: 'lazy',
      decoding: 'async',
    };
    if (cls) attrs.class = text(cls);
    if (fallback) {
      attrs.onerror = `this.src='${text(fallback).replace(/'/g, '%27')}'`;
    }

    const plainImg = () => {
      const parts = [`src="${escapeHtml(src)}"`];
      for (const [k, v] of Object.entries(attrs)) parts.push(`${k}="${escapeHtml(v)}"`);
      return `<img ${parts.join(' ')}>`;
    };

    if (!isLocalImage(src)) return plainImg();

    const file = path.join(INPUT_DIR, src.split('?')[0]);
    if (!fs.existsSync(file)) {
      console.warn(`[image] File not found, using a plain <img>: ${file}`);
      return plainImg();
    }
    try {
      const metadata = await Image(file, {
        widths: [400, 800, 1200],
        formats: ['webp', 'jpeg'],
        outputDir: path.join(OUTPUT_DIR, 'img'),
        urlPath: '/img/',
      });
      return Image.generateHTML(metadata, { ...attrs, sizes: text(sizes) });
    } catch (err) {
      console.warn(`[image] Could not process ${file} (${err.message}), using a plain <img>`);
      return plainImg();
    }
  });

  // --- Files copied as they are ----------------------------------------------
  eleventyConfig.addPassthroughCopy({ 'src/js': 'js' });
  eleventyConfig.addPassthroughCopy({ 'src/images': 'images' });

  // Dev server: reload the browser when Tailwind rewrites the stylesheet.
  eleventyConfig.setServerOptions({ watch: [path.join(OUTPUT_DIR, 'css', 'site.css')] });

  return {
    dir: {
      input: INPUT_DIR,
      output: OUTPUT_DIR,
      includes: '_includes',
      data: '_data',
    },
    pathPrefix: PATH_PREFIX,
    templateFormats: ['njk'],
    htmlTemplateEngine: 'njk',
  };
}
