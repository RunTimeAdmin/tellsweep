// node --test   (from the deslop folder)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lintSite, RULES } from '../deslop.mjs';

// a paired, well-set base, so that each case below trips only the rule it is about
const BASE = `body { font-family: "Public Sans", sans-serif; font-weight: 300; } h1 { font-family: "Fraunces", serif; font-weight: 800; } b { font-weight: 650; }`;
const ids = (files) => new Set(lintSite(files).map((f) => f.id));
const css = (text) => ids([{ path: 'a.css', text: BASE + '\n' + text }]);
const page = (body, style = '') => ids([{ path: 'index.html', text: `<html><head><title>Bar</title><style>${BASE}${style}</style></head><body>${body}</body></html>` }]);
const has = (set, id) => assert.ok(set.has(id), `expected ${id}, got ${[...set].join(', ') || 'nothing'}`);
const hasNot = (set, id) => assert.ok(!set.has(id), `did not expect ${id}`);

test('the clean base has no findings', () => assert.deepEqual([...css('')], []));

test('purple-gradient', () => {
  has(css('.hero { background: linear-gradient(90deg, #7C3AED, #ec4899); }'), 'purple-gradient');
  has(css('.hero { background-image: radial-gradient(circle, violet, black); }'), 'purple-gradient');
  has(css(':root { --a: #6366f1; } .hero { background: linear-gradient(var(--a), #000); }'), 'purple-gradient');
  hasNot(css('.hero { background: linear-gradient(#111, #333); }'), 'purple-gradient');
});

test('trust-gradient', () => {
  has(css('.hero { background: linear-gradient(90deg, #3b82f6, #06b6d4); }'), 'trust-gradient');
  has(css('.hero { background: linear-gradient(blue, cyan); }'), 'trust-gradient');
  hasNot(css('.hero { background: linear-gradient(#3b82f6, #111); }'), 'trust-gradient');
});

test('ai-default-indigo', () => {
  has(css('.btn { background: #4F46E5; }'), 'ai-default-indigo');
  has(css(':root { --accent: #6366f1; }'), 'ai-default-indigo');
  hasNot(css('.btn { background: #c2410c; }'), 'ai-default-indigo');
  hasNot(css('.hero { background: linear-gradient(#6366f1, #000); }'), 'ai-default-indigo'); // reported once, as the gradient
});

test('emoji-icon', () => {
  has(page('<h3>🚀 Fast</h3>'), 'emoji-icon');
  has(page('<button class="go">✨ Try it</button>'), 'emoji-icon');
  has(page('<span class="feature-icon">🎯</span>'), 'emoji-icon');
  hasNot(page('<p>We went to the launch 🚀 and it was loud.</p>'), 'emoji-icon');
});

test('left-accent-card', () => {
  has(css('.card { border-left: 4px solid #c2410c; border-radius: 12px; }'), 'left-accent-card');
  has(css('.card { border-left: 3px solid red; } .card { border-radius: 8px; }'), 'left-accent-card');
  hasNot(css('.card { border-left: 4px solid red; border-radius: 0; }'), 'left-accent-card');
  hasNot(css('.card { border-left: 1px solid #ddd; border-radius: 8px; }'), 'left-accent-card');
});

test('invented-metric and filler-copy', () => {
  has(page('<p>Ship 10x faster.</p>'), 'invented-metric');
  has(page('<p>99.99% uptime, always.</p>'), 'invented-metric');
  hasNot(page('<p>We lost $10 million in 2 days.</p>'), 'invented-metric');
  has(page('<p>Lorem ipsum dolor sit amet</p>'), 'filler-copy');
  has(page('<h3>Feature one</h3>'), 'filler-copy');
  hasNot(page('<p>The feature we are proudest of.</p>'), 'filler-copy');
});

test('instrument-serif-italic', () => {
  has(css('em { font-family: "Instrument Serif", serif; font-style: italic; }'), 'instrument-serif-italic');
  has(css('@font-face { font-family: "Instrument Serif"; font-style: italic; src: url(i.woff2); }'), 'instrument-serif-italic');
  has(page('<link href="https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1" rel="stylesheet">'), 'instrument-serif-italic');
  hasNot(css('h1 { font-family: "Instrument Serif", serif; }'), 'instrument-serif-italic');
});

test('single-typeface, stock-display-font, few-weights', () => {
  const one = ids([{ path: 'a.css', text: 'body { font-family: Inter, sans-serif; } h1 { font-weight: 700; }' }]);
  has(one, 'single-typeface'); has(one, 'stock-display-font'); has(one, 'few-weights');
  const paired = ids([{ path: 'a.css', text: 'body { font-family: Inter, sans-serif; } h1 { font-family: Fraunces, serif; }' }]);
  hasNot(paired, 'single-typeface'); hasNot(paired, 'stock-display-font');
  has(ids([{ path: 'a.css', text: 'body { font-family: Fraunces; } .hero-title { font-family: "Space Grotesk"; }' }]), 'stock-display-font');
  hasNot(ids([{ path: 'a.css', text: 'body { font-family: Fraunces; } code { font-family: "JetBrains Mono"; }' }]), 'stock-display-font');
  hasNot(ids([{ path: 'a.css', text: 'h1 { font-family: Fraunces; } .card__title span { font-family: Inter; }' }]), 'stock-display-font'); // a span inside a title is not the title
  has(ids([{ path: 'a.css', text: 'body { font-family: Fraunces; } .card, .card__title { font-family: Inter; }' }]), 'stock-display-font');
  hasNot(css(''), 'few-weights');
});

test('tight-headline-tracking', () => {
  has(css('h1 { letter-spacing: -0.025em; }'), 'tight-headline-tracking');
  has(css('.big { font-size: 4rem; letter-spacing: -2px; }'), 'tight-headline-tracking');
  has(css('.lede { font-size: clamp(1.5rem, 5vw, 5rem); letter-spacing: -0.03em; }'), 'tight-headline-tracking');
  hasNot(css('h1 { letter-spacing: -0.01em; }'), 'tight-headline-tracking');
  hasNot(css('.small { font-size: 14px; letter-spacing: -0.03em; }'), 'tight-headline-tracking');
});

test('gradient-text', () => {
  has(css('h1 span { background: linear-gradient(#c2410c, #f59e0b); -webkit-background-clip: text; color: transparent; }'), 'gradient-text');
  hasNot(css('h1 span { background: #c2410c; background-clip: text; }'), 'gradient-text');
});

test('caps-tracking', () => {
  has(css('.eyebrow { text-transform: uppercase; }'), 'caps-tracking');
  has(css('.eyebrow { text-transform: uppercase; letter-spacing: 0.02em; }'), 'caps-tracking');
  hasNot(css('.eyebrow { text-transform: uppercase; letter-spacing: .08em; }'), 'caps-tracking');
  hasNot(css('.eyebrow { text-transform: uppercase; } .eyebrow { letter-spacing: 0.1em; }'), 'caps-tracking');
  hasNot(css(':root { --track: 0.12em; } .eyebrow { text-transform: uppercase; letter-spacing: var(--track); }'), 'caps-tracking');
  hasNot(css('.eyebrow { font-size: 12px; text-transform: uppercase; letter-spacing: 1px; }'), 'caps-tracking');
});

test('long-dash, in copy but not in code, scripts or comments', () => {
  has(page('<p>It was late — very late.</p>'), 'long-dash');
  has(page('<p>Open &mdash; come in.</p>'), 'long-dash');
  has(page('<p>Open – come in.</p>'), 'long-dash');
  has(page('<img src="a.png" alt="A bar — at night">'), 'long-dash');
  hasNot(page('<p>Open 2019–2024.</p>'), 'long-dash');
  hasNot(page('<script>const s = "a — b";</script><code>x — y</code><!-- a — b --><p>Fine.</p>'), 'long-dash');
});

test('slop-copy and filler-words', () => {
  has(page('<p>Unlock seamless workflows.</p>'), 'slop-copy');
  has(page('<p>It’s not just a bar, it’s a lifestyle.</p>'), 'slop-copy');
  hasNot(page('<p>The elevator is out back.</p>'), 'slop-copy');
  has(page('<p>Leverage your data.</p>'), 'slop-copy');
  hasNot(page('<p>He opened 100x leverage on ETH. The Leverage Trader.</p>'), 'slop-copy'); // the trading word, not the verb
  has(page('<p>It is basically a bar.</p>'), 'filler-words');
  hasNot(page('<p>It is a bar.</p>'), 'filler-words');
});

test('placeholder-image', () => {
  has(page('<img src="https://images.unsplash.com/photo-1" alt="">'), 'placeholder-image');
  has(css('.hero { background: url(https://picsum.photos/800); }'), 'placeholder-image');
  hasNot(page('<img src="img/bar.webp" alt="">'), 'placeholder-image');
});

test('a deslop-ok comment keeps a finding on its own line or the next, for the rules it names only', () => {
  hasNot(css('h1 span { background: linear-gradient(#fff, #f0c); -webkit-background-clip: text; } /* deslop-ok gradient-text: house fade */'), 'gradient-text');
  hasNot(css('/* deslop-ok gradient-text */\nh1 span { background: linear-gradient(#fff, #f0c); -webkit-background-clip: text; }'), 'gradient-text');
  has(css('/* deslop-ok gradient-text */\n\nh1 span { background: linear-gradient(#fff, #f0c); -webkit-background-clip: text; }'), 'gradient-text'); // two lines down is too far
  has(css('h1 span { background: linear-gradient(#fff, #f0c); -webkit-background-clip: text; } /* deslop-ok caps-tracking */'), 'gradient-text');
  hasNot(page('<p>Open when the door is unlocked.</p><!-- deslop-ok slop-copy: a real door -->'), 'slop-copy');
  has(page('<p>Unlock seamless workflows.</p>\n<!-- deslop-ok slop-copy -->\n<p>Unlock more.</p>'), 'slop-copy');
});

test('findings give the file and line', () => {
  const [f] = lintSite([{ path: 'css/site.css', text: 'a { color: red; }\n\n.btn {\n  background: #6366f1;\n}' }]).filter((x) => x.id === 'ai-default-indigo');
  assert.equal(f.file, 'css/site.css'); assert.equal(f.line, 4); assert.equal(f.severity, 'P0');
});

test('every rule has a severity and words, and none of them uses a long dash', () => {
  for (const [id, [sev, what, fix]] of Object.entries(RULES)) {
    assert.match(sev, /^P[012]$/, id); assert.ok(what && fix, id); assert.ok(!/[—–]/.test(what + fix), id);
  }
});

test('command line: exit 1 with a must-fix finding, 0 without', () => {
  const dir = mkdtempSync(join(tmpdir(), 'deslop-')), cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'deslop.mjs');
  try {
    writeFileSync(join(dir, 'site.css'), BASE);
    writeFileSync(join(dir, 'index.html'), '<p>Fine.</p>');
    let r = spawnSync(process.execPath, [cli, dir], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /clean/);
    writeFileSync(join(dir, 'index.html'), '<h3>🚀 Fast</h3>');
    r = spawnSync(process.execPath, [cli, dir, '--json'], { encoding: 'utf8' });
    assert.equal(r.status, 1); assert.equal(JSON.parse(r.stdout)[0].findings[0].id, 'emoji-icon');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
