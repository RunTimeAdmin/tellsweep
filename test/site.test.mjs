// node --test   (from the tellsweep folder)
// tellsweep-ok-file waiver-no-reason: these tests check bare waivers on purpose
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lintSite, RULES } from '../tellsweep.mjs';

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
  has(page('<p>Say goodbye to spreadsheets. Everything you need to ship, all in one place.</p>'), 'slop-copy');
  has(page('<p>Whatever you build, we’ve got you covered.</p>'), 'slop-copy');
  has(page('<p>Whether you’re a solo founder or a growing team, it scales.</p>'), 'slop-copy');
  hasNot(page('<p>Whether you’re an existing customer or not, call us.</p>'), 'slop-copy');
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

// the rules adapted from unslop-anything
test('clickable-div', () => {
  has(page('<div class="row" onclick="go()">Open</div>'), 'clickable-div');
  has(page('<a onclick="go()">Open</a>'), 'clickable-div');
  hasNot(page('<a href="/menu/" onclick="track()">Menu</a>'), 'clickable-div');
  hasNot(page('<div role="button" tabindex="0" onclick="go()">Open</div>'), 'clickable-div');
  hasNot(page('<button onclick="go()">Open the menu</button>'), 'clickable-div');
});

test('focus-removed', () => {
  has(css('a:focus { outline: none; }'), 'focus-removed');
  has(css('button { outline: 0; }'), 'focus-removed');
  hasNot(css('button { outline: none; } button:focus-visible { outline: 2px solid #c2410c; }'), 'focus-removed');
  hasNot(css('button { outline: 0.125rem solid #c2410c; }'), 'focus-removed');
});

test('img-no-alt', () => {
  has(page('<img src="bar.webp">'), 'img-no-alt');
  hasNot(page('<img src="bar.webp" alt="">'), 'img-no-alt');
  hasNot(page('<img src="bar.webp" alt="The bar at night">'), 'img-no-alt');
});

test('zoom-disabled', () => {
  const head = (c) => ids([{ path: 'index.html', text: `<html><head><meta name="viewport" content="${c}"><style>${BASE}</style></head><body></body></html>` }]);
  has(head('width=device-width, user-scalable=no'), 'zoom-disabled');
  has(head('width=device-width, initial-scale=1, maximum-scale=1'), 'zoom-disabled');
  hasNot(head('width=device-width, initial-scale=1'), 'zoom-disabled');
  hasNot(head('width=device-width, maximum-scale=5'), 'zoom-disabled');
});

test('reduced-motion', () => {
  has(css('@keyframes blink { to { opacity: 0; } } .sign { animation: blink 1s 3; }'), 'reduced-motion');
  hasNot(css('@keyframes blink { to { opacity: 0; } } .sign { animation: blink 1s 3; } @media (prefers-reduced-motion: reduce) { .sign { animation: none; } }'), 'reduced-motion');
  hasNot(css('.sign { animation: none; }'), 'reduced-motion');
});

test('nested-cards', () => {
  has(page('<div class="card"><div class="price-card">$5</div></div>'), 'nested-cards');
  has(page('<section class="lime__card"><article class="card"><p>x</p></article></section>'), 'nested-cards');
  hasNot(page('<div class="card"><div class="card__body">x</div></div><div class="card">y</div>'), 'nested-cards');
  hasNot(page('<div class="card"><img src="a.webp" alt=""></div><div class="card"><p>y</p></div>'), 'nested-cards');
});

test('oops-error', () => {
  has(page('<p>Oops! Something went wrong.</p>'), 'oops-error');
  hasNot(page('<p>The jukebox did not answer. Try again in a minute.</p>'), 'oops-error');
  hasNot(page('<script>console.log("something went wrong")</script><p>Fine.</p>'), 'oops-error');
});

test('unverified-claim', () => {
  has(page('<p>Trusted by 10,000+ teams</p>'), 'unverified-claim');
  has(page('<p>Join over 5k creators today.</p>'), 'unverified-claim');
  hasNot(page('<p>Trusted by the regulars.</p>'), 'unverified-claim');
});

test('transition-all', () => {
  has(css('.btn { transition: all .2s ease; }'), 'transition-all');
  has(css('.btn { transition: .3s ease; }'), 'transition-all');
  hasNot(css('.btn { transition: color .2s, transform .2s; }'), 'transition-all');
  hasNot(css('.btn { transition: .2s opacity; }'), 'transition-all');
  assert.equal(lintSite([{ path: 'a.css', text: BASE + '.a { transition: all .2s; } .b { transition: all .3s; }' }]).filter((f) => f.id === 'transition-all').length, 1);
});

test('hover-scale', () => {
  has(css('.card:hover { transform: scale(1.05); }'), 'hover-scale');
  has(css('.tile:hover { transform: translateY(-4px); }'), 'hover-scale');
  hasNot(css('.btn:hover { transform: translateY(-2px); }'), 'hover-scale');
  hasNot(css('.card:hover { transform: scale(1.01); }'), 'hover-scale');
  hasNot(css('.card:hover { background: #222; }'), 'hover-scale');
});

test('decorative-pulse', () => {
  has(css('.badge { animation: pulse 2s infinite; }'), 'decorative-pulse');
  hasNot(css('.loader { animation: spin 1s linear infinite; }'), 'decorative-pulse');
  hasNot(css('.badge { animation: pulse 2s 3; }'), 'decorative-pulse');
});

test('glow-shadow', () => {
  has(css('.sign { box-shadow: 0 0 24px #ff2e9a; }'), 'glow-shadow');
  has(css('h2 { text-shadow: 0 0 12px rgba(111, 243, 255, .8); }'), 'glow-shadow');
  hasNot(css('.card { box-shadow: 0 4px 16px rgba(0, 0, 0, .3); }'), 'glow-shadow');
  hasNot(css('.card { box-shadow: 6px 6px 0 #ff2e9a; }'), 'glow-shadow'); // a hard offset shadow, not a glow
});

test('numbered-eyebrow and scroll-cue', () => {
  has(page('<span>01 \u00b7 The loop</span><h2>Loop</h2><span>02 \u00b7 The fix</span>'), 'numbered-eyebrow');
  hasNot(page('<span>01 \u00b7 The loop</span><h2>Loop</h2>'), 'numbered-eyebrow');
  hasNot(page('<p>From 01/02/2021 to 03/04/2021.</p>'), 'numbered-eyebrow');
  has(page('<div class="hero"><span>Scroll to discover</span></div>'), 'scroll-cue');
  hasNot(page('<p>Scroll down to the table of contents.</p>'), 'scroll-cue');
});

test('status-dot', () => {
  has(css('.dot { width: 8px; height: 8px; border-radius: 50%; background: #22c55e; }'), 'status-dot');
  hasNot(css('.dot { width: 24px; height: 24px; border-radius: 50%; background: #22c55e; }'), 'status-dot');
  hasNot(css('.dot { width: 8px; height: 8px; background: #22c55e; }'), 'status-dot');
});

test('icon-tile', () => {
  has(css('.feature__icon { width: 44px; height: 44px; border-radius: 12px; background: rgba(194, 65, 12, .12); display: grid; place-items: center; }'), 'icon-tile');
  hasNot(css('.feature__icon { width: 44px; height: 44px; border-radius: 12px; background: #c2410c; display: grid; place-items: center; }'), 'icon-tile');
  hasNot(css('.feature__icon { width: 44px; height: 44px; background: rgba(194, 65, 12, .12); }'), 'icon-tile');
});

test('glass-everywhere', () => {
  has(css('.a { backdrop-filter: blur(8px); } .b { backdrop-filter: blur(8px); } .c { backdrop-filter: blur(8px); }'), 'glass-everywhere');
  hasNot(css('.bar { backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px); } .sheet { backdrop-filter: blur(8px); }'), 'glass-everywhere');
  hasNot(css('.a { backdrop-filter: none; } .b { backdrop-filter: none; } .c { backdrop-filter: none; }'), 'glass-everywhere');
});

test('vague-button', () => {
  has(page('<button>Submit</button>'), 'vague-button');
  has(page('<a href="/x/">Click here</a>'), 'vague-button');
  has(page('<input type="submit">'), 'vague-button');
  hasNot(page('<button>Book a table</button>'), 'vague-button');
  hasNot(page('<input type="submit" value="Send the order">'), 'vague-button');
});

test('low-contrast', () => {
  has(css('.note { color: #999; background: #fff; }'), 'low-contrast');
  has(css(':root { --dim: #777; } .note { color: var(--dim); background-color: #fff; }'), 'low-contrast');
  hasNot(css('.note { color: #595959; background: #fff; }'), 'low-contrast'); // 7:1
  hasNot(css('.big { color: #888; background: #fff; font-size: 32px; }'), 'low-contrast'); // 3.5:1 passes for large text
  hasNot(css('.note { color: rgba(0,0,0,.4); background: #fff; }'), 'low-contrast'); // alpha: cannot tell
  hasNot(css('.note { color: #999; }'), 'low-contrast');
});

test('unnamed-control', () => {
  has(page('<button><svg viewBox="0 0 8 8"><path d="M0 0h8"/></svg></button>'), 'unnamed-control');
  has(page('<a href="/menu/"><i class="icon-menu"></i></a>'), 'unnamed-control');
  hasNot(page('<button aria-label="Close"><svg viewBox="0 0 8 8"></svg></button>'), 'unnamed-control');
  hasNot(page('<a href="/"><img src="logo.png" alt="Tequi-La-La home"></a>'), 'unnamed-control');
  hasNot(page('<button>Book a table</button>'), 'unnamed-control');
  hasNot(page('<a id="top"></a>'), 'unnamed-control'); // an anchor, not a link
  hasNot(page('<button type="button" data-go hidden></button>'), 'unnamed-control'); // empty: a script fills it
});

test('input-no-label', () => {
  has(page('<input type="email" placeholder="Email">'), 'input-no-label');
  has(page('<textarea></textarea>'), 'input-no-label');
  hasNot(page('<label for="e">Email</label><input id="e" type="email">'), 'input-no-label');
  hasNot(page('<label>Email <input type="email"></label>'), 'input-no-label');
  hasNot(page('<input type="search" aria-label="Search the menu">'), 'input-no-label');
  hasNot(page('<input type="hidden" name="t"><input type="submit" value="Send the order">'), 'input-no-label');
});

test('no-viewport', () => {
  has(page('<p>Hi.</p>'), 'no-viewport'); // the test page has a head and no viewport tag
  hasNot(ids([{ path: 'a.html', text: '<html><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body></body></html>' }]), 'no-viewport');
  hasNot(ids([{ path: 'part.html', text: '<p>A fragment with no head.</p>' }]), 'no-viewport');
  // a share-image template, pinned to 1200x630 and rendered to PNG by a script, is never served as a page
  const card = (style) => ids([{ path: 'site/og.html', text: `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Share image</title><style>${style}</style></head><body><h1>Hi</h1></body></html>` }]);
  for (const id of ['no-viewport', 'no-description', 'no-canonical', 'no-og-image', 'title-length']) {
    hasNot(card('html, body { width: 1200px; height: 630px; margin: 0; overflow: hidden; }'), id);
    hasNot(card('/* og */ body{height:630px;width:1200px}'), id);
  }
  has(card('body { max-width: 1200px; min-height: 630px; }'), 'no-viewport'); // a capped, growing page is a page
  has(card('.card { width: 1200px; height: 630px; }'), 'no-viewport'); // a fixed box inside a page is not the page
  hasNot(ids([{ path: 'og.html', text: '<html><head><title>x</title></head><body style="width:1200px;height:630px"></body></html>' }]), 'no-viewport');
});

test('paste-blocked', () => {
  has(page('<label>Password <input type="password" onpaste="return false"></label>'), 'paste-blocked');
  has(page('<label>Code <input onpaste="event.preventDefault()"></label>'), 'paste-blocked');
  hasNot(page('<label>Code <input onpaste="trim(this)"></label>'), 'paste-blocked');
});

test('heading-skip', () => {
  has(page('<h1>Bar</h1><h3>Hours</h3>'), 'heading-skip');
  hasNot(page('<h1>Bar</h1><h2>Hours</h2><h3>Kitchen</h3><h2>Menu</h2>'), 'heading-skip');
  hasNot(page('<h2>A fragment can start lower</h2><h3>Fine</h3>'), 'heading-skip');
});

test('input-type', () => {
  has(page('<label>Email <input type="text" name="email"></label>'), 'input-type');
  has(page('<label>Phone <input name="phone-number"></label>'), 'input-type');
  hasNot(page('<label>Email <input type="email" name="email"></label>'), 'input-type');
  hasNot(page('<label>Name <input type="text" name="nickname"></label>'), 'input-type');
});

test('autocomplete-off', () => {
  has(page('<form autocomplete="off"></form>'), 'autocomplete-off');
  has(page('<label>Email <input type="email" autocomplete="off"></label>'), 'autocomplete-off');
  has(page('<label>Name <input name="full-name" autocomplete="off"></label>'), 'autocomplete-off');
  hasNot(page('<label>Code <input name="otp" autocomplete="off"></label>'), 'autocomplete-off');
  hasNot(page('<label>Handle <input id="up-name" autocomplete="off"></label>'), 'autocomplete-off'); // a game handle
  hasNot(page('<label>Email <input type="email" autocomplete="email"></label>'), 'autocomplete-off');
});

test('layout-animation', () => {
  has(css('.drawer { transition: left .3s ease; }'), 'layout-animation');
  has(css('@keyframes grow { from { width: 0; } to { width: 100%; } }'), 'layout-animation');
  hasNot(css('.drawer { transition: transform .3s ease, opacity .3s; }'), 'layout-animation');
  hasNot(css('@keyframes fade { from { opacity: 0; } to { opacity: 1; } }'), 'layout-animation');
  assert.equal(lintSite([{ path: 'a.css', text: BASE + '.a { transition: top .2s; } .b { transition: left .2s; }' }]).filter((x) => x.id === 'layout-animation').length, 1);
});

test('layout-animation leaves fills and folding panels alone: no transform does their job', () => {
  for (const ok of ['.progress-bar { transition: width .3s ease; }', '.battery-bar-fill { transition: width .3s; }',
    '.collapsing { transition: height .35s ease; }', '.collapsing.collapse-horizontal { transition: width .35s ease; }',
    '.skip-link { transition: top .3s; }', '@keyframes accordion-down { from { height: 0; } to { height: var(--radix-accordion-content-height); } }'])
    hasNot(css(ok), 'layout-animation');
  has(css('.progress-bar { transition: left .3s ease; }'), 'layout-animation');
  has(css('.nav-link::after { transition: width .3s ease; }'), 'layout-animation');
  has(css('.sidebar { transition: height .3s ease; }'), 'layout-animation');
  has(css('.progress-bar { transition: width .3s; } .drawer { transition: left .3s; }'), 'layout-animation');
});

test('border-wide-shadow: three boxes with a hairline border and a wide soft shadow, reported once', () => {
  const box = (sel, shadow = '0 18px 40px rgba(0, 0, 0, .1)', more = '') => `${sel} { border: 1px solid #ddd; box-shadow: ${shadow}; ${more} }\n`;
  const three = (...rest) => css(['.card', '.panel', '.stat'].map((s) => box(s, ...rest)).join(''));
  has(three(), 'border-wide-shadow');
  has(css(':root { --deep: 0 1px 2px #0001, 0 1.5rem 3rem rgba(0, 0, 0, .1); }' + ['.a', '.b', '.c'].map((s) => box(s, 'var(--deep)')).join('')), 'border-wide-shadow');
  const found = lintSite([{ path: 'a.css', text: BASE + ['.a', '.b', '.c', '.d'].map((s) => box(s)).join('') }]).filter((f) => f.id === 'border-wide-shadow');
  assert.equal(found.length, 1); assert.match(found[0].snippet, /^4 boxes, first \.a/);
  hasNot(css(box('.card') + box('.panel')), 'border-wide-shadow'); // two can be a choice
  hasNot(three('0 1px 3px rgba(0, 0, 0, .1)'), 'border-wide-shadow'); // a tight shadow
  hasNot(three('0 0 40px #0af'), 'border-wide-shadow'); // no offset: that is glow-shadow
  hasNot(three('inset 0 18px 40px #0001'), 'border-wide-shadow');
  hasNot(three(undefined, 'position: absolute;'), 'border-wide-shadow'); // floats above the page
  hasNot(css(box('.modal') + box('.dropdown') + box('.tooltip') + box('.card')), 'border-wide-shadow');
  hasNot(css(['.a', '.b', '.c'].map((s) => `${s} { border-bottom: 1px solid #ddd; box-shadow: 0 18px 40px #0001; }`).join('')), 'border-wide-shadow');
});

test('huge-z-index', () => {
  has(css('.modal { z-index: 99999; }'), 'huge-z-index');
  hasNot(css('.modal { z-index: 50; }'), 'huge-z-index');
});

test('tiny-text and tight-line-height', () => {
  has(css('p { font-size: 11px; }'), 'tiny-text');
  has(css('.menu li { font-size: 0.7rem; }'), 'tiny-text');
  hasNot(css('html { font-size: 62.5%; } small { font-size: 10px; }'), 'tiny-text');
  has(css('body { line-height: 1.1; }'), 'tight-line-height');
  has(css('p { font-size: 20px; line-height: 22px; }'), 'tight-line-height');
  hasNot(css('p { line-height: 1.6; } h1 { line-height: 1; }'), 'tight-line-height');
});

test('vh-height', () => {
  has(css('.hero { min-height: 100vh; }'), 'vh-height');
  hasNot(css('.hero { min-height: 100vh; min-height: 100dvh; }'), 'vh-height');
  hasNot(css('.hero { min-height: 60vh; }'), 'vh-height');
});

test('small-target', () => {
  has(css('.close-btn { width: 16px; height: 16px; }'), 'small-target');
  hasNot(css('.close-btn { width: 16px; height: 16px; padding: 8px; }'), 'small-target');
  hasNot(css('.close-btn { width: 44px; height: 44px; }'), 'small-target');
  has(css('button.x { width: 20px; height: 20px; }'), 'small-target');
  hasNot(css('.dot { width: 8px; height: 8px; }'), 'small-target');
  hasNot(css('.mbtn__dot { width: 14px; height: 14px; }'), 'small-target'); // a part of a button, not the button
});

// a complete, well-formed page, so each case below trips only the rule it is about
const FULL = (body, headExtra = '', title = 'Bar') => `<!doctype html>\n<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${title}</title>${headExtra}<style>${BASE}</style></head><body>${body}</body></html>`;
const full = (body, headExtra, title) => ids([{ path: 'index.html', text: FULL(body, headExtra, title) }]);

// what a page needs for search and sharing, and a title of a good length
const SEO = '<meta name="description" content="Tequila, darts and pool in a walk-in bar."><link rel="canonical" href="https://a.fun/"><meta property="og:image" content="https://a.fun/og.png">';
const GOOD_TITLE = 'Tequi-La: tequila, darts and pool in a walk-in bar';
const seo = (body, headExtra = '', title = GOOD_TITLE, path = 'index.html') => ids([{ path, text: FULL(body, SEO + headExtra, title) }]);

test('the full page frame has no findings', () => assert.deepEqual([...seo('<h1>Tequi-La</h1><p>Fine.</p>')], []));

test('no-doctype, no-lang, charset-missing, no-title', () => {
  has(ids([{ path: 'a.html', text: FULL('').replace('<!doctype html>\n', '') }]), 'no-doctype');
  has(ids([{ path: 'a.html', text: FULL('').replace(' lang="en"', '') }]), 'no-lang');
  has(ids([{ path: 'a.html', text: FULL('').replace('<meta charset="utf-8">', '') }]), 'charset-missing');
  has(ids([{ path: 'a.html', text: FULL('').replace('<meta charset="utf-8">', '<!--' + 'x'.repeat(1100) + '--><meta charset="utf-8">') }]), 'charset-missing');
  has(full('', '', ' '), 'no-title');
  for (const id of ['no-doctype', 'no-lang', 'charset-missing', 'no-title']) hasNot(ids([{ path: 'part.html', text: '<p>A fragment.</p>' }]), id);
});

test('duplicate-title and duplicate-description across pages', () => {
  const d = '<meta name="description" content="Tequila and darts.">';
  const two = (t2, d2) => ids([{ path: 'a/index.html', text: FULL('', d, 'Bar') }, { path: 'b/index.html', text: FULL('', d2, t2) }]);
  has(two('Bar', d), 'duplicate-title'); has(two('Bar', d), 'duplicate-description');
  hasNot(two('Darts', '<meta name="description" content="Darts at the bar.">'), 'duplicate-title');
  hasNot(two('Darts', '<meta name="description" content="Darts at the bar.">'), 'duplicate-description');
});

test('canonical-mismatch', () => {
  has(full('', '<link rel="canonical" href="https://a.fun/x/"><meta property="og:url" content="https://a.fun/y/">'), 'canonical-mismatch');
  hasNot(full('', '<link rel="canonical" href="https://a.fun/x/"><meta property="og:url" content="https://a.fun/x">'), 'canonical-mismatch');
});

test('bad-json-ld and meta-refresh', () => {
  has(full('', '<script type="application/ld+json">{"@type": "VideoGame",}</script>'), 'bad-json-ld');
  hasNot(full('', '<script type="application/ld+json">{"@type": "VideoGame"}</script>'), 'bad-json-ld');
  has(full('', '<meta http-equiv="refresh" content="0; url=/">'), 'meta-refresh');
});

test('duplicate-id and broken-idref', () => {
  has(full('<p id="a">1</p><p id="a">2</p>'), 'duplicate-id');
  hasNot(full('<p id="a">1</p><p id="b">2</p>'), 'duplicate-id');
  has(full('<label for="nope">Name</label><input id="name">'), 'broken-idref');
  has(full('<button aria-controls="menu">Menu</button>'), 'broken-idref');
  hasNot(full('<label for="name">Name</label><input id="name"><p id="h">Hi</p><div aria-labelledby="h">x</div>'), 'broken-idref');
});

test('iframe-no-title', () => {
  has(full('<iframe src="/game/"></iframe>'), 'iframe-no-title');
  hasNot(full('<iframe src="/game/" title="The darts board"></iframe>'), 'iframe-no-title');
});

test('aria-hidden-focusable', () => {
  has(full('<div aria-hidden="true"><a href="/">Home</a></div>'), 'aria-hidden-focusable');
  has(full('<button aria-hidden="true">x</button>'), 'aria-hidden-focusable');
  hasNot(full('<div aria-hidden="true"><a href="/" tabindex="-1">Home</a></div>'), 'aria-hidden-focusable');
  hasNot(full('<div aria-hidden="true" inert><button>x</button></div>'), 'aria-hidden-focusable');
  hasNot(full('<div aria-hidden="true"><span>decor</span></div><a href="/">Home</a>'), 'aria-hidden-focusable');
  hasNot(full('<nav class="menu" aria-hidden="true"><a href="#a">A</a></nav>', '<style>.menu { visibility: hidden; } .menu.is-open { visibility: visible; }</style>'), 'aria-hidden-focusable');
  has(full('<nav class="menu" aria-hidden="true"><a href="#a">A</a></nav>', '<style>.menu { transform: translateY(-100%); }</style>'), 'aria-hidden-focusable'); // moved off screen, still tabbable
});

test('img-no-size and lazy-first-image', () => {
  has(full('<img src="a.webp" alt="A">'), 'img-no-size');
  hasNot(full('<img src="a.webp" alt="A" width="400" height="300">'), 'img-no-size');
  hasNot(full('<img class="hero" src="a.webp" alt="A">', '<style>.hero { aspect-ratio: 16 / 9; }</style>'), 'img-no-size');
  hasNot(full('<div class="gallery"><img src="a.webp" alt="A"></div>', '<style>.gallery img { width: 200px; height: 200px; }</style>'), 'img-no-size');
  has(full('<div class="other"><img src="a.webp" alt="A"></div>', '<style>.gallery img { width: 200px; height: 200px; }</style>'), 'img-no-size'); // only inside .gallery
  hasNot(full('<img src="a.webp" alt="A">', '<style>img { width: 64px; height: 64px; }</style>'), 'img-no-size'); // a bare img rule sizes them all
  hasNot(full('<img data-card-img alt="Share card">'), 'img-no-size'); // no source yet: a script fills it
  has(full('<img src="a.webp" alt="A">', '<style>img { width: 100%; height: auto; }</style>'), 'img-no-size'); // the classic jump
  has(full('<img src="a.webp" alt="A" width="4" height="3" loading="lazy">'), 'lazy-first-image');
  hasNot(full('<img src="a.webp" alt="A" width="4" height="3"><img src="b.webp" alt="B" width="4" height="3" loading="lazy">'), 'lazy-first-image');
});

test('font-display', () => {
  has(css('@font-face { font-family: "Archivo"; src: url(a.woff2); }'), 'font-display');
  hasNot(css('@font-face { font-family: "Archivo"; src: url(a.woff2); font-display: swap; }'), 'font-display');
  has(css('@font-face { font-family: "A"; src: url(a.woff2); font-display: swap; } @font-face { font-family: "B"; src: url(b.woff2); }'), 'font-display'); // each face stands alone
});

test('font-not-woff2', () => {
  has(css('@font-face { font-family: "A"; src: url(a.ttf) format("truetype"); font-display: swap; }'), 'font-not-woff2');
  has(css('@font-face { font-family: "A"; src: url(a.woff) format("woff"); font-display: swap; }'), 'font-not-woff2');
  hasNot(css('@font-face { font-family: "A"; src: url(a.woff2) format("woff2"), url(a.woff) format("woff"); font-display: swap; }'), 'font-not-woff2');
  hasNot(css('@font-face { font-family: "A"; src: local("Arial"); font-display: swap; }'), 'font-not-woff2'); // nothing to download
});

test('mixed-content', () => {
  has(page('<img src="http://cdn.example.com/a.png" alt="A">'), 'mixed-content');
  has(page('<script src="http://cdn.example.com/a.js"></script>'), 'mixed-content');
  has(page('<img src="a.png" srcset="a.png 1x, http://cdn.example.com/a2.png 2x" alt="A">'), 'mixed-content');
  has(page('<video src="a.mp4" poster="http://cdn.example.com/p.jpg"></video>'), 'mixed-content');
  has(page('<link rel="stylesheet" href="http://cdn.example.com/a.css">'), 'mixed-content');
  has(page('<link rel="shortcut icon" href="http://example.com/favicon.ico">'), 'mixed-content');
  has(page('<div style="background: url(http://cdn.example.com/a.png)"></div>'), 'mixed-content');
  has(page('', '.hero { background: url("http://cdn.example.com/a.png"); }'), 'mixed-content');
  has(css('@import url(http://cdn.example.com/b.css);'), 'mixed-content');
  has(css('@import "http://cdn.example.com/b.css";'), 'mixed-content');
  hasNot(page('<a href="http://example.com/">Old site</a><link rel="canonical" href="http://example.com/">'), 'mixed-content'); // links, not loads
  hasNot(page('<img src="https://cdn.example.com/a.png" alt="A"><img src="/a.png" alt="B"><svg xmlns="http://www.w3.org/2000/svg"></svg>'), 'mixed-content');
  hasNot(page('<script src="http://localhost:5173/@vite/client"></script><img src="http://127.0.0.1/a.png" alt="A">'), 'mixed-content'); // browsers trust localhost
  hasNot(page('<!-- <img src="http://old.example.com/a.png"> --><script>const u = "<img src=\'http://x.example.com/a.png\'>";</script>'), 'mixed-content');
});

test('empty-heading', () => {
  has(full('<h2> </h2>'), 'empty-heading');
  has(full('<h2><span></span></h2>'), 'empty-heading');
  hasNot(full('<h2 id="score"></h2>'), 'empty-heading'); // a script fills it
  hasNot(full('<h2 data-l-title tabindex="-1"></h2><h1 class="t" data-stage-title></h1>'), 'empty-heading'); // a bare data- hook
  hasNot(full('<h2><img src="logo.svg" alt="Tequi-La-La" width="1" height="1"></h2>'), 'empty-heading');
});

test('scale-from-zero', () => {
  has(css('@keyframes pop { from { transform: scale(0); } to { transform: scale(1); } }'), 'scale-from-zero');
  has(css('.tip { transform: translateY(4px) scale(0, 0); transition: transform .2s ease-out; }'), 'scale-from-zero');
  has(css('.dot { scale: 0; }'), 'scale-from-zero');
  hasNot(css('.tip { transform: scale(0.95); opacity: 0; }'), 'scale-from-zero');
  hasNot(css('.link::after { transform: scaleX(0); }'), 'scale-from-zero'); // an underline that draws in is fine
  hasNot(css('.card { transform: scale(0.5); }'), 'scale-from-zero');
});

test('ease-in-transition', () => {
  has(css('.menu { transition: transform .26s ease-in; }'), 'ease-in-transition');
  has(css(':root { --e: ease-in; } .menu { transition-timing-function: var(--e); }'), 'ease-in-transition');
  hasNot(css('.menu { transition: transform .26s ease-in-out; }'), 'ease-in-transition');
  hasNot(css('.menu { transition: transform .2s ease-out; }'), 'ease-in-transition');
  hasNot(css('.ufo { animation: fly .6s ease-in; }'), 'ease-in-transition'); // a keyframe exit may speed up
});

test('sticky-hover, reported once for the site', () => {
  has(css('a:hover { color: #c2410c; }'), 'sticky-hover');
  hasNot(css('@media (hover: hover) { a:hover { color: #c2410c; } }'), 'sticky-hover');
  hasNot(css('@media (hover: hover) and (pointer: fine) { .btn:hover { background: #111; } }'), 'sticky-hover');
  hasNot(css('@media (any-hover: hover) { a:hover { color: #c2410c; } }'), 'sticky-hover');
  has(css('@media (hover: none) { a:hover { color: #c2410c; } }'), 'sticky-hover');
  has(css('@media (hover: hover) { a:hover { color: red; } } .b:hover { color: blue; }'), 'sticky-hover');
  const found = lintSite([{ path: 'a.css', text: BASE + '\na:hover { color: red; } .b:hover { color: blue; }' }]).filter((f) => f.id === 'sticky-hover');
  assert.equal(found.length, 1);
  assert.match(found[0].snippet, /^2 hover rules/);
});

test('slow-ui-motion', () => {
  has(css('.btn { transition: background .4s ease; }'), 'slow-ui-motion');
  has(css('.nav a { transition: color 350ms ease, opacity .1s; }'), 'slow-ui-motion');
  has(css('.mobile-menu { transition: transform 600ms ease-out, visibility 600ms; }'), 'slow-ui-motion');
  has(css('.tooltip { transition-duration: 0.4s; }'), 'slow-ui-motion');
  hasNot(css('.btn { transition: background .2s ease; }'), 'slow-ui-motion');
  hasNot(css('.drawer { transition: transform 450ms ease-out; }'), 'slow-ui-motion'); // panels may take 500ms
  hasNot(css('.hero-image { transition: opacity 1.2s ease; }'), 'slow-ui-motion'); // not a control
  hasNot(css('.btn { transition: transform .2s ease .5s; }'), 'slow-ui-motion'); // the delay is not the duration
  hasNot(css('.tabular { transition: opacity .6s; }'), 'slow-ui-motion');
});

test('a deslop-ok comment keeps a finding on its own line or the next, for the rules it names only', () => {
  hasNot(css('h1 span { background: linear-gradient(#fff, #f0c); -webkit-background-clip: text; } /* deslop-ok gradient-text: house fade */'), 'gradient-text');
  hasNot(css('/* deslop-ok gradient-text */\nh1 span { background: linear-gradient(#fff, #f0c); -webkit-background-clip: text; }'), 'gradient-text');
  has(css('/* deslop-ok gradient-text */\n\nh1 span { background: linear-gradient(#fff, #f0c); -webkit-background-clip: text; }'), 'gradient-text'); // two lines down is too far
  has(css('h1 span { background: linear-gradient(#fff, #f0c); -webkit-background-clip: text; } /* deslop-ok caps-tracking: names another rule */'), 'gradient-text');
  hasNot(page('<p>Open when the door is unlocked.</p><!-- deslop-ok slop-copy: a real door -->'), 'slop-copy');
  hasNot(page('<p>Open when the door is unlocked.</p><!-- tellsweep-ok slop-copy: a real door -->'), 'slop-copy');
  has(page('<p>Unlock seamless workflows.</p>\n<!-- deslop-ok slop-copy -->\n<p>Unlock more.</p>'), 'slop-copy');
});

test('findings give the file and line', () => {
  const [f] = lintSite([{ path: 'css/site.css', text: 'a { color: red; }\n\n.btn {\n  background: #6366f1;\n}' }]).filter((x) => x.id === 'ai-default-indigo');
  assert.equal(f.file, 'css/site.css'); assert.equal(f.line, 4); assert.equal(f.severity, 'P1');
});

test('every rule has a severity and words, and none of them uses a long dash', () => {
  for (const [id, [sev, what, fix]] of Object.entries(RULES)) {
    assert.match(sev, /^P[012]$/, id); assert.ok(what && fix, id); assert.ok(!/[—–]/.test(what + fix), id);
  }
});

test('command line: exit 1 with a must-fix finding, 0 without', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-')), cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'tellsweep.mjs');
  try {
    writeFileSync(join(dir, 'site.css'), BASE);
    writeFileSync(join(dir, 'index.html'), '<p>Fine.</p>');
    let r = spawnSync(process.execPath, [cli, dir], { encoding: 'utf8' });
    assert.match(r.stdout, /no robots\.txt/); assert.match(r.stdout, /no sitemap\.xml/);
    writeFileSync(join(dir, 'robots.txt'), 'User-agent: *\nAllow: /\nSitemap: https://a.fun/sitemap.xml\n');
    writeFileSync(join(dir, 'sitemap.xml'), '<urlset></urlset>');
    writeFileSync(join(dir, 'favicon.ico'), '');
    r = spawnSync(process.execPath, [cli, dir], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /clean/);
    // a look rule is a warning: reported, but the build passes
    writeFileSync(join(dir, 'index.html'), '<h3>🚀 Fast</h3>');
    r = spawnSync(process.execPath, [cli, dir, '--json'], { encoding: 'utf8' });
    assert.equal(r.status, 0); assert.equal(JSON.parse(r.stdout)[0].findings[0].id, 'emoji-icon');
    // copy nobody should ship fails it
    writeFileSync(join(dir, 'index.html'), '<p>Lorem ipsum dolor sit amet.</p>');
    r = spawnSync(process.execPath, [cli, dir, '--json'], { encoding: 'utf8' });
    assert.equal(r.status, 1); assert.equal(JSON.parse(r.stdout)[0].findings[0].id, 'filler-copy');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// ideas from Illyism/seo-skills (MIT)
test('no-description, no-canonical, no-og-image', () => {
  const bare = full('<h1>Tequi-La</h1>', '', GOOD_TITLE);
  for (const id of ['no-description', 'no-canonical', 'no-og-image']) { has(bare, id); hasNot(seo('<h1>Tequi-La</h1>'), id); }
  for (const id of ['no-description', 'no-canonical', 'no-og-image']) hasNot(ids([{ path: '404.html', text: FULL('<h1>Not found</h1>', '', GOOD_TITLE) }]), id);
  for (const id of ['no-description', 'no-canonical', 'no-og-image']) hasNot(ids([{ path: 'part.html', text: '<p>A fragment.</p>' }]), id);
});

test('noindex-left-on', () => {
  has(seo('<h1>Tequi-La</h1>', '<meta name="robots" content="noindex, nofollow">'), 'noindex-left-on');
  has(seo('<h1>Tequi-La</h1>', '<meta name="googlebot" content="none">'), 'noindex-left-on');
  hasNot(seo('<h1>Tequi-La</h1>', '<meta name="robots" content="index, follow, max-image-preview:large">'), 'noindex-left-on');
  hasNot(ids([{ path: 'errors/404.html', text: FULL('<h1>Not found</h1>', SEO + '<meta name="robots" content="noindex">', GOOD_TITLE) }]), 'noindex-left-on');
});

test('h1-count', () => {
  has(seo('<p>No heading.</p>'), 'h1-count');
  has(seo('<h1>One</h1><h1>Two</h1>'), 'h1-count');
  hasNot(seo('<h1>One</h1><h2>Two</h2>'), 'h1-count');
  hasNot(seo('<h1>One</h1><!-- <h1>old</h1> --><script>const t = "<h1>x</h1>";</script>'), 'h1-count');
});

test('title-length', () => {
  has(seo('<h1>Bar</h1>', '', 'Bar'), 'title-length');
  has(seo('<h1>Bar</h1>', '', 'Tequi-La: tequila, darts, pool, karaoke and a gator in a walk-in bar'), 'title-length');
  hasNot(seo('<h1>Bar</h1>'), 'title-length');
  hasNot(seo('<h1>Bar</h1>', '', 'Tequi-La &amp; friends: darts and pool tonight'), 'title-length'); // an entity counts as one character
  hasNot(seo('<h1>Not found</h1>', '', 'Not found', '404.html'), 'title-length');
});

test('a redirect stub is not checked for search', () => {
  const stub = ids([{ path: 'log/index.html', text: FULL('<p><a href="/#log">The log is on the homepage.</a></p>', '<meta name="robots" content="noindex"><meta http-equiv="refresh" content="0; url=/#log">', 'The log') }]);
  for (const id of ['noindex-left-on', 'no-description', 'no-canonical', 'no-og-image', 'h1-count', 'title-length']) hasNot(stub, id);
  has(stub, 'meta-refresh');
});

test('generic-image-name', () => {
  for (const src of ['img/image1.png', 'hero.webp', '/a/Screenshot_2.png', 'untitled.jpg', '12.jpg', 'IMG_0042.JPG', 'b1946ac9-2c3d-4e5f-9a8b-123456789abc.webp']) {
    has(page(`<img src="${src}" alt="A" width="1" height="1">`), 'generic-image-name');
  }
  for (const src of ['img/tequila-bar-counter.webp', 'hero-gator.webp', 'og.png?v=2', 'data:image/png;base64,AAAA']) {
    hasNot(page(`<img src="${src}" alt="A" width="1" height="1">`), 'generic-image-name');
  }
});

test('robots-sitemap and a robots.txt that blocks everything', () => {
  const site = (robots, sitemap = true) => ids_(robots, sitemap);
  const ids_ = (robots, sitemap) => new Set(lintSite([{ path: 'index.html', text: FULL('<h1>Tequi-La</h1>', SEO, GOOD_TITLE) }], { root: { robots, sitemap } }).map((f) => f.id));
  has(site(null), 'robots-sitemap');
  has(site('User-agent: *\nAllow: /\n', true), 'robots-sitemap'); // no Sitemap: line
  has(site('User-agent: *\nAllow: /\nSitemap: https://a.fun/sitemap.xml\n', false), 'robots-sitemap'); // no sitemap file
  hasNot(site('User-agent: *\nAllow: /\nSitemap: https://a.fun/sitemap.xml\n'), 'robots-sitemap');
  has(site('User-agent: *\nDisallow: /\nSitemap: https://a.fun/sitemap.xml\n'), 'noindex-left-on');
  has(site('User-agent: Googlebot\nUser-agent: *\nDisallow: /\n'), 'noindex-left-on');
  hasNot(site('User-agent: GPTBot\nDisallow: /\n\nUser-agent: *\nDisallow: /admin/\nSitemap: https://a.fun/sitemap.xml\n'), 'noindex-left-on');
  hasNot(site('User-agent: *\nDisallow:\nSitemap: https://a.fun/sitemap.xml\n'), 'noindex-left-on'); // an empty Disallow allows everything
  hasNot(ids([{ path: 'index.html', text: FULL('<h1>Tequi-La</h1>', SEO, GOOD_TITLE) }]), 'robots-sitemap'); // a single file has no root
});

// from Hallmark's gates (MIT)
test('italic-word-heading', () => {
  has(page('<h2>The science is not <em>the bit.</em></h2>'), 'italic-word-heading');
  has(page('<h1>Trash <span class="italic">or</span> Treasure</h1>'), 'italic-word-heading');
  hasNot(page('<h2><em>Through it.</em></h2>'), 'italic-word-heading'); // the whole heading set one way
  hasNot(page('<p>Plain <em>emphasis</em> in a paragraph is fine.</p>'), 'italic-word-heading');
});

test('autoplay-unmuted', () => {
  has(page('<video src="a.mp4" autoplay loop></video>'), 'autoplay-unmuted');
  hasNot(page('<video src="a.mp4" autoplay muted loop playsinline></video>'), 'autoplay-unmuted');
  hasNot(page('<video src="a.mp4" controls></video>'), 'autoplay-unmuted');
});

test('hidden-until-js', () => {
  has(css('.reveal { opacity: 0; transform: translateY(12px); }'), 'hidden-until-js');
  has(css('.fade-in-up { visibility: hidden; }'), 'hidden-until-js');
  hasNot(css('html.js .reveal { opacity: 0; }'), 'hidden-until-js');
  hasNot(css('.reveal { opacity: 0; animation: rise .6s ease-out forwards; }'), 'hidden-until-js');
  hasNot(css('.tooltip { opacity: 0; }'), 'hidden-until-js'); // not a reveal class
});

test('focus-fade', () => {
  has(css('a:focus-visible { outline: 2px solid #c2410c; transition: outline-color .2s; }'), 'focus-fade');
  has(css('.btn { transition: outline .2s ease-out, color .2s; }'), 'focus-fade');
  hasNot(css('.btn { transition: color .2s ease-out; } .btn:focus-visible { outline: 2px solid #c2410c; }'), 'focus-fade');
});

test('pure-black-white', () => {
  has(css('a:hover { color: #fff; }'), 'pure-black-white');
  has(css('.panel { background: black; }'), 'pure-black-white');
  hasNot(css(':root { --paper: #fff; } .panel { background: var(--paper); }'), 'pure-black-white');
  hasNot(css('.panel { background: #fbf8f1; color: #1d1a16; white-space: nowrap; }'), 'pure-black-white');
});

test('too-many-families', () => {
  has(css('h1 { font-family: "Bungee"; } p { font-family: "VT323"; } code { font-family: "Courier New"; } .a { font-family: "Special Elite"; }'), 'too-many-families');
  hasNot(css('code { font-family: "JetBrains Mono", monospace; }'), 'too-many-families'); // the base pair plus one
});

test('caps-display-leading', () => {
  has(css('.hero-title { text-transform: uppercase; line-height: .9; }'), 'caps-display-leading');
  hasNot(css('.hero-title { text-transform: uppercase; line-height: 1.04; letter-spacing: .06em; }'), 'caps-display-leading');
  hasNot(css('.hero-title { line-height: .9; }'), 'caps-display-leading'); // not caps
});

test('template-punctuation', () => {
  has(page('<p class="meta">Jan 4 · 6 min read · Design</p>'), 'template-punctuation');
  has(page('<a href="/docs/">Learn more →</a>'), 'template-punctuation');
  hasNot(page('<a href="/">← Back to the bar</a>'), 'template-punctuation');
  hasNot(page('<p>Tequila · darts</p>'), 'template-punctuation'); // one separator is not a meta string
});

test('vw-width', () => {
  has(css('.band { width: 100vw; }'), 'vw-width');
  hasNot(css('dialog { width: min(640px, calc(100vw - 32px)); }'), 'vw-width');
  hasNot(css('.band { width: 100%; }'), 'vw-width');
});

test('double-sticky', () => {
  has(css('.site-head { position: sticky; top: 0; } .section-head { position: sticky; top: 0; }'), 'double-sticky');
  hasNot(css('.site-head { position: sticky; top: 0; } .dlg-head { position: sticky; top: 0; }'), 'double-sticky'); // inside a dialog
  hasNot(css('.site-head { position: sticky; top: 0; } .section-head { position: sticky; top: 64px; }'), 'double-sticky');
});

test('bounce-easing', () => {
  has(css('.knob { transition: rotate .35s cubic-bezier(.3, 1.6, .5, 1); }'), 'bounce-easing');
  has(css(':root { --e-back: cubic-bezier(.34, 1.56, .64, 1); } .btn { transition: transform .2s var(--e-back); }'), 'bounce-easing');
  hasNot(css('.btn { transition: transform .2s cubic-bezier(.2, .8, .2, 1); }'), 'bounce-easing');
});

test('svg-no-label', () => {
  has(page('<svg viewBox="0 0 10 10"><path d="M0 0h10"/></svg>'), 'svg-no-label');
  has(page('<canvas id="scene"></canvas>'), 'svg-no-label');
  hasNot(page('<svg aria-hidden="true" viewBox="0 0 10 10"><path d="M0 0h10"/></svg>'), 'svg-no-label');
  hasNot(page('<svg role="img" aria-label="Bar map" viewBox="0 0 10 10"></svg>'), 'svg-no-label');
  hasNot(page('<svg viewBox="0 0 10 10"><title>Bar map</title></svg>'), 'svg-no-label');
  hasNot(page('<svg style="display:none"><symbol id="i"></symbol></svg>'), 'svg-no-label');
  hasNot(page('<canvas id="scene">A 3D view of the bar.</canvas>'), 'svg-no-label');
});

test('browser-chrome', () => {
  has(page('<div class="shot"><div class="browser-bar"><span></span></div><img src="tequila-bar.png" alt="The bar" width="1" height="1"></div>'), 'browser-chrome');
  has(page('<div class="mock__traffic-lights"></div>'), 'browser-chrome');
  hasNot(page('<figure><img src="tequila-bar.png" alt="The bar" width="1" height="1"></figure>'), 'browser-chrome');
});

test('eyebrow-label', () => {
  has(page('<p class="eyebrow">Biological computing</p><h1>3DMIND</h1>'), 'eyebrow-label');
  has(page('<span class="hero__kicker">New</span>\n<h2>Darts night</h2>'), 'eyebrow-label');
  hasNot(page('<h1>3DMIND</h1><p class="eyebrow">Not before a heading</p>'), 'eyebrow-label');
});

test('straight-quotes and three-dot-ellipsis', () => {
  has(page('<p>She said "is it out on PC yet?" twice.</p>'), 'straight-quotes');
  hasNot(page('<p>She said “is it out on PC yet?” twice.</p>'), 'straight-quotes');
  has(page('<p>Price ... on request.</p>'), 'three-dot-ellipsis');
  hasNot(page('<p>Price … on request.</p>'), 'three-dot-ellipsis');
  hasNot(page('<p>CA 6b7KQs... and https://web.archive.org/web/...</p>'), 'three-dot-ellipsis'); // truncated hash and address
});

// from Checka11y.css, A11Y.css and stylelint-a11y (MIT)
test('nested-interactive', () => {
  has(page('<a href="/menu/"><button type="button">Open</button></a>'), 'nested-interactive');
  has(page('<button type="button">Buy <a href="/terms/">terms</a></button>'), 'nested-interactive');
  hasNot(page('<a href="/menu/">Menu</a> <button type="button">Open</button>'), 'nested-interactive');
  hasNot(page('<a name="top"><button type="button">Top</button></a>'), 'nested-interactive'); // an <a> with no href is not interactive
});

test('list-markup', () => {
  has(page('<ul><div>Tequila</div></ul>'), 'list-markup');
  has(page('<dl><span>Term</span></dl>'), 'list-markup');
  hasNot(page('<ul><li>Tequila</li><li>Darts</li></ul>'), 'list-markup');
  hasNot(page('<ul><li>Tequila<li>Darts</ul>'), 'list-markup'); // end tags left out
  hasNot(page('<dl><div><dt>Term</dt><dd>Meaning</dd></div></dl>'), 'list-markup');
});

test('positive-tabindex, tabindex-removed, accesskey, bad-dir', () => {
  has(page('<a href="/" tabindex="3">Home</a>'), 'positive-tabindex');
  hasNot(page('<div tabindex="0" role="button" onclick="go()">Go</div>'), 'positive-tabindex');
  has(page('<a href="/menu/" tabindex="-1">Menu</a>'), 'tabindex-removed');
  hasNot(page('<button type="button" role="tab" tabindex="-1">Darts</button>'), 'tabindex-removed'); // roving tabindex in a widget
  hasNot(page('<div aria-hidden="true"><a href="/" tabindex="-1">Home</a></div>'), 'tabindex-removed');
  hasNot(page('<h2 id="menu" tabindex="-1">Menu</h2>'), 'tabindex-removed'); // a focus target, not a control
  has(page('<a href="/" accesskey="h">Home</a>'), 'accesskey');
  has(page('<p dir="left">Text</p>'), 'bad-dir');
  hasNot(page('<p dir="rtl">Text</p>'), 'bad-dir');
});

test('role-img-no-name and input image alt', () => {
  has(page('<div role="img" class="logo"></div>'), 'role-img-no-name');
  hasNot(page('<div role="img" aria-label="The bar at night"></div>'), 'role-img-no-name');
  has(page('<input type="image" src="go.png">'), 'img-no-alt');
  hasNot(page('<input type="image" src="go.png" alt="Search">'), 'img-no-alt');
});

test('link-as-button, button-no-type, fake-disabled', () => {
  has(page('<a href="#" onclick="open()">Open</a>'), 'link-as-button');
  has(page('<a href="javascript:void(0)">Open</a>'), 'link-as-button');
  hasNot(page('<a href="#menu">Menu</a>'), 'link-as-button');
  hasNot(page('<a href="#" download class="btn">Save the card</a>'), 'link-as-button'); // a script fills the address
  has(page('<form><input aria-label="Name"><button>Cancel</button></form>'), 'button-no-type');
  hasNot(page('<form><button type="submit">Send</button></form>'), 'button-no-type');
  hasNot(page('<button>Open</button>'), 'button-no-type'); // outside a form it submits nothing
  has(page('<button type="button" class="btn btn--disabled">Buy</button>'), 'fake-disabled');
  hasNot(page('<button type="button" class="btn btn--disabled" disabled>Buy</button>'), 'fake-disabled');
});

test('unlabelled-navs, section-no-heading', () => {
  has(page('<nav><a href="/">Home</a></nav><nav><a href="/terms/">Terms</a></nav>'), 'unlabelled-navs');
  hasNot(page('<nav aria-label="Main"><a href="/">Home</a></nav><nav aria-label="Footer"><a href="/terms/">Terms</a></nav>'), 'unlabelled-navs');
  hasNot(page('<nav><a href="/">Home</a></nav>'), 'unlabelled-navs');
  has(page('<section><p>No heading here.</p></section>'), 'section-no-heading');
  hasNot(page('<section><h2>Darts</h2><p>Board.</p></section>'), 'section-no-heading');
  hasNot(page('<section aria-label="Darts"><p>Board.</p></section>'), 'section-no-heading');
  has(page('<section><h2>Outer</h2><section><p>Inner has none.</p></section></section>'), 'section-no-heading');
});

test('generic-alt', () => {
  for (const alt of ['image', 'Logo', 'photo of the bar', 'IMG_0042.jpg', 'company logo']) has(page(`<img src="a.webp" alt="${alt}" width="1" height="1">`), 'generic-alt');
  hasNot(page('<img src="logo.webp" alt="The bar logo" aria-hidden="true" width="1" height="1">'), 'generic-alt');
  for (const alt of ['', 'Two glasses of tequila on the bar', 'Tequi-La']) hasNot(page(`<img src="a.webp" alt="${alt}" width="1" height="1">`), 'generic-alt');
});

test('new-tab-unannounced, doc-link-unannounced', () => {
  has(page('<a href="https://x.com/bar" target="_blank" rel="noopener">X</a>'), 'new-tab-unannounced');
  hasNot(page('<a href="https://x.com/bar" target="_blank" rel="noopener">X (opens in a new tab)</a>'), 'new-tab-unannounced');
  hasNot(page('<a href="https://x.com/bar" target="_blank" aria-label="X, opens in a new tab">X</a>'), 'new-tab-unannounced');
  has(page('<a href="/menu.pdf">Our menu</a>'), 'doc-link-unannounced');
  hasNot(page('<a href="/menu.pdf">Our menu (PDF, 2 MB)</a>'), 'doc-link-unannounced');
});

test('underline-element, obsolete-element, text-justify', () => {
  has(page('<p>Read <u>this</u>.</p>'), 'underline-element');
  has(page('<center>Old</center>'), 'obsolete-element');
  has(page('<marquee>Old</marquee>'), 'obsolete-element');
  hasNot(page('<menu><li><button type="button">Copy</button></li></menu>'), 'obsolete-element'); // <menu> is current HTML again
  hasNot(page('<hgroup><h1>Bar</h1><p>Tequila</p></hgroup>'), 'obsolete-element');
  has(css('p { text-align: justify; }'), 'text-justify');
  hasNot(css('p { text-align: start; }'), 'text-justify');
});

test('fake-urgency', () => {
  has(page('<p>Only 3 spots left! 12 people are viewing this right now.</p>'), 'fake-urgency');
  has(page('<p>Limited-time offer. Act now.</p>'), 'fake-urgency');
  hasNot(page('<p>We seat 40 people. Book a table online.</p>'), 'fake-urgency');
});

test('proof-claim', () => {
  has(page('<p>As seen on TV and in the papers.</p>'), 'proof-claim');
  has(page('<p>\u2605\u2605\u2605\u2605\u2605 from our guests</p>'), 'proof-claim');
  has(page('<p>SOC 2 Type II certified and HIPAA compliant.</p>'), 'proof-claim');
  hasNot(page('<p>Our SOC team watches the logs. Rated by guests on Google.</p>'), 'proof-claim');
});
