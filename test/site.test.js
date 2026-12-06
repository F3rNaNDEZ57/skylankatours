// Builds the site with test content and checks the HTML with plain string checks.
// Run with: npm test
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const ELEVENTY = path.join(ROOT, 'node_modules', '@11ty', 'eleventy', 'cmd.cjs');
const FIXTURES = path.join(ROOT, 'test', 'fixtures', 'content');

const tempDirs = [];
function tempDir(name) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `skylanka-${name}-`));
  tempDirs.push(dir);
  return dir;
}

// Runs an Eleventy build and returns the generated index.html.
function build({ contentDir, pathPrefix } = {}) {
  const outputDir = tempDir('out');
  const env = { ...process.env, CONTENT_DIR: contentDir, OUTPUT_DIR: outputDir };
  if (pathPrefix === undefined) delete env.PATH_PREFIX;
  else env.PATH_PREFIX = pathPrefix;
  const log = execFileSync(process.execPath, [ELEVENTY, '--quiet'], { cwd: ROOT, env, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  return { html: fs.readFileSync(path.join(outputDir, 'index.html'), 'utf8'), outputDir, log };
}

function readSiteObject(html) {
  const match = html.match(/window\.SITE = (.*?);<\/script>/);
  assert.ok(match, 'window.SITE script is present');
  return JSON.parse(match[1]);
}

let fixtureBuild;
before(() => {
  fixtureBuild = build({ contentDir: FIXTURES });
});
after(() => {
  for (const dir of tempDirs) fs.rmSync(dir, { recursive: true, force: true });
});

test('1. published reviews show, the unpublished one does not', () => {
  const { html } = fixtureBuild;
  assert.ok(html.includes('Anna Fixture'));
  assert.ok(html.includes('Fixture review A.'));
  assert.ok(html.includes('Ben Fixture'));
  assert.ok(html.includes('Fixture review B.'));
  assert.ok(!html.includes('Carl Hidden'));
  assert.ok(!html.includes('Fixture review C.'));
  assert.ok(!html.includes('id="review-empty"'));
});

test('2. visitor-written text is escaped, never raw', () => {
  const { html } = fixtureBuild;
  assert.ok(html.includes('&lt;script&gt;alert(1)&lt;/script&gt;'));
  assert.ok(!html.includes('<script>alert(1)</script>'));
  assert.ok(!/<script>alert\(1\)/.test(html));
});

test('3. a YouTube Shorts link becomes a 9:16 lite embed with its video ID', () => {
  const { html } = fixtureBuild;
  assert.ok(html.includes('data-yt-id="dQw4w9WgXcQ"'));
  assert.ok(html.includes('data-ratio="9:16"'));
  assert.ok(html.includes('aspect-[9/16]'));
  assert.ok(html.includes('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg'));
  assert.ok(!html.includes('aspect-video'), 'review B has no video, so no 16:9 box');
  assert.ok(!html.includes('<iframe'), 'no iframe until the visitor taps play');
});

test('4. review summary shows count 2 and average 4.5', () => {
  const { html } = fixtureBuild;
  assert.ok(/★ 4\.5/.test(html));
  assert.ok(/<span>2 reviews<\/span>/.test(html));
});

test('5. vehicle cards and booking options come from the fixture', () => {
  const { html } = fixtureBuild;
  assert.equal((html.match(/class="fleet-card /g) || []).length, 1);
  assert.ok(html.includes('Luxury Tourist Coach'));
  assert.ok(html.includes('<option value="Luxury Tourist Coach (29 – 45 Seats)">Luxury Tourist Coach (29 – 45 Seats)</option>'));
  assert.ok(!html.includes('Toyota KDH Tourist Van'));
  // Only the filter buttons for categories that have vehicles are shown.
  assert.ok(html.includes('data-filter="bus"'));
  assert.ok(!html.includes('data-filter="van"'));
  assert.ok(!html.includes('data-filter="car"'));
  // The tour card also comes from the fixture.
  assert.equal((html.match(/class="tour-inquire-btn /g) || []).length, 1);
});

test('6. window.SITE holds the WhatsApp number from the settings fixture', () => {
  const { html } = fixtureBuild;
  const settings = JSON.parse(fs.readFileSync(path.join(FIXTURES, 'settings.json'), 'utf8'));
  const site = readSiteObject(html);
  assert.equal(site.whatsapp, settings.whatsapp);
  assert.equal(site.email, settings.email);
  assert.equal(site.phones.length, settings.phones.length);
  assert.ok(html.includes(`https://wa.me/${settings.whatsapp}`));
});

test('7. the Tailwind Play CDN is gone', () => {
  assert.ok(!fixtureBuild.html.includes('cdn.tailwindcss.com'));
  assert.ok(!fixtureBuild.html.includes('tailwind.config'));
});

test('8. PATH_PREFIX is added to internal URLs', () => {
  const { html } = build({ contentDir: FIXTURES, pathPrefix: '/skylankatours' });
  assert.ok(html.includes('href="/skylankatours/css/site.css"'));
  assert.ok(html.includes('src="/skylankatours/js/main.js"'));
  assert.ok(html.includes('src="/skylankatours/js/reviews.js"'));
  // Without a prefix the URLs stay at the root.
  assert.ok(fixtureBuild.html.includes('href="/css/site.css"'));
});

test('9. with no review service set, the form falls back to WhatsApp and shows no Turnstile', () => {
  const { html } = fixtureBuild;
  assert.ok(html.includes('Send Review via WhatsApp'));
  assert.ok(!html.includes('cf-turnstile'));
  assert.ok(html.includes('name="website"') && html.includes('tabindex="-1"') && html.includes('autocomplete="off"'));
});

test('10. a missing local photo does not crash the build', () => {
  const contentDir = tempDir('content');
  fs.cpSync(FIXTURES, contentDir, { recursive: true });
  fs.writeFileSync(
    path.join(contentDir, 'reviews', '2026-12-01-dora.json'),
    JSON.stringify({ name: 'Dora Photo', rating: 5, date: '2026-12-01', text: 'Photo file is missing on purpose.', photo: '/images/uploads/does-not-exist.jpg', video: '', source: 'website', published: true })
  );
  const { html } = build({ contentDir });
  assert.ok(html.includes('Dora Photo'));
  assert.ok(html.includes('<img src="/images/uploads/does-not-exist.jpg"'));
});

test('real content: 4 vehicles, 3 tours and the empty reviews state', () => {
  const { html } = build({ contentDir: path.join(ROOT, 'content') });
  assert.equal((html.match(/class="fleet-card /g) || []).length, 4);
  assert.equal((html.match(/class="tour-inquire-btn /g) || []).length, 3);
  assert.ok(html.includes('id="review-empty"'));
  assert.ok(html.includes('Be the first to leave a review!'));
  assert.ok(!html.includes('id="review-summary"'));
  assert.ok(!html.includes('Review us on Google'));
});
