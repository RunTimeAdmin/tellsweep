// The launch readiness checks: what a website most often ships without (src/site-root.mjs, the launch rules in
// src/site.mjs, and src/rules/public-env-secret.mjs). The whole-site checks run on a folder, so most of these tests
// write a small site to a throwaway folder and run the command line on it.
// tellsweep-ok-file secret-in-code public-env-secret: the tests feed these examples to the rules
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lintSite } from '../tellsweep.mjs';
import { siteRoot } from '../src/site-root.mjs';
import publicEnvSecret from '../src/rules/public-env-secret.mjs';
import secretInCode from '../src/rules/secret-in-code.mjs';

const cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'tellsweep.mjs');
const PAGE = (body, head = '') => `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Tequi-La, a tequila bar in Leander</title>${head}</head><body><h1>Tequi-La</h1>${body}</body></html>`;
const READY = {
  'robots.txt': 'User-agent: *\nAllow: /\nSitemap: https://tequi.la/sitemap.xml\n',
  'sitemap.xml': '<urlset></urlset>',
  'favicon.ico': '',
  '404.html': PAGE('<p>That page is not here. <a href="/">Back home</a>.</p>'),
};
function scan(files, ...args) {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-launch-'));
  try {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
    const r = spawnSync(process.execPath, [cli, dir, '--json', '--fail-on', 'none', ...args], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout)[0].findings;
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
const ids = (findings) => new Set(findings.map((f) => f.id));
const has = (set, id) => assert.ok(set.has(id), `expected ${id}, got ${[...set].join(', ') || 'nothing'}`);
const hasNot = (set, id) => assert.ok(!set.has(id), `did not expect ${id}`);

test('a ready site has none of the launch findings', () => {
  const found = ids(scan({ ...READY, 'index.html': PAGE('<p>Open late.</p>'), 'about.html': PAGE('<a href="index.html">Home</a>') }));
  for (const id of ['no-favicon', 'no-404-page', 'robots-sitemap', 'broken-link', 'no-privacy-page', 'no-terms-page']) hasNot(found, id);
});

test('no-favicon', () => {
  const { 'favicon.ico': _, ...rest } = READY;
  has(ids(scan({ ...rest, 'index.html': PAGE('') })), 'no-favicon');
  hasNot(ids(scan({ ...rest, 'index.html': PAGE('', '<link rel="icon" href="data:,">') })), 'no-favicon');
  hasNot(ids(scan({ ...rest, 'index.html': PAGE(''), 'public/favicon.svg': '<svg/>' })), 'no-favicon');
  hasNot(ids(scan({ ...rest, 'next.config.js': 'module.exports = {}', 'app/icon.png': '', 'app/page.tsx': 'export default () => null' })), 'no-favicon');
  // a library with an HTML example is not a website
  hasNot(ids(scan({ 'examples/demo.html': PAGE(''), 'index.js': 'module.exports = 1' })), 'no-favicon');
});

test('no-404-page', () => {
  const { '404.html': _, ...rest } = READY;
  has(ids(scan({ ...rest, 'index.html': PAGE(''), 'about.html': PAGE('') })), 'no-404-page');
  // a one-page site with no router has one address
  hasNot(ids(scan({ ...rest, 'index.html': PAGE('') })), 'no-404-page');
  const spa = { ...rest, 'index.html': PAGE('<div id="root"></div>'), 'package.json': '{"dependencies":{"react-router-dom":"6"}}' };
  has(ids(scan({ ...spa, 'src/App.jsx': '<Routes><Route path="/" element={<Home />} /></Routes>' })), 'no-404-page');
  hasNot(ids(scan({ ...spa, 'src/App.jsx': '<Routes><Route path="*" element={<Missing />} /></Routes>' })), 'no-404-page');
  hasNot(ids(scan({ ...rest, 'next.config.js': 'module.exports = {}', 'app/not-found.tsx': 'export default () => null' })), 'no-404-page');
});

test('robots-sitemap looks where frameworks keep them, and only on a website', () => {
  const page = { 'index.html': PAGE(''), 'favicon.ico': '' };
  has(ids(scan(page)), 'robots-sitemap');
  hasNot(ids(scan({ ...page, 'public/robots.txt': READY['robots.txt'], 'public/sitemap.xml': '<urlset/>' })), 'robots-sitemap');
  hasNot(ids(scan({ 'next.config.mjs': 'export default {}', 'app/robots.ts': '', 'app/sitemap.ts': '', 'app/favicon.ico': '' })), 'robots-sitemap');
  hasNot(ids(scan({ ...page, 'package.json': '{"devDependencies":{"vite-plugin-sitemap":"1"}}', 'public/robots.txt': READY['robots.txt'] })), 'robots-sitemap');
  hasNot(ids(scan({ 'docs/example.html': PAGE(''), 'lib.js': '' })), 'robots-sitemap');
  // a robots.txt that blocks everything is reported on any folder
  has(ids(scan({ 'robots.txt': 'User-agent: *\nDisallow: /\n', 'lib.js': '' })), 'noindex-left-on');
});

test('no-privacy-page and no-terms-page', () => {
  const form = PAGE('<form method="post" action="/join"><label>Email <input type="email" name="email" required></label><button>Join</button></form>');
  has(ids(scan({ ...READY, 'index.html': form })), 'no-privacy-page');
  hasNot(ids(scan({ ...READY, 'index.html': form + '<a href="/privacy.html">Privacy</a>', 'privacy.html': PAGE('') })), 'no-privacy-page');
  has(ids(scan({ ...READY, 'index.html': PAGE('<script async src="https://www.googletagmanager.com/gtag/js?id=G-8H2K4P"></script>') })), 'no-privacy-page');
  // the template's placeholder ID tracks nobody yet
  hasNot(ids(scan({ ...READY, 'index.html': PAGE("<script>ga('create', 'UA-XXXXX-Y', 'auto')</script><script src=\"https://www.google-analytics.com/analytics.js\"></script>") })), 'no-privacy-page');
  const login = PAGE('<form method="post"><label>Email <input type="email" name="email" required></label><label>Password <input type="password" name="pw" required></label></form><a href="/privacy">Privacy</a>');
  has(ids(scan({ ...READY, 'index.html': login })), 'no-terms-page');
  hasNot(ids(scan({ ...READY, 'index.html': login + '<a href="/terms">Terms of service</a>' })), 'no-terms-page');
  const app = { ...READY, 'index.html': PAGE('<div id="root"></div>'), 'src/Login.jsx': 'export const go = () => supabase.auth.signUp({ email, password })' };
  const found = ids(scan(app));
  has(found, 'no-terms-page'); has(found, 'no-privacy-page');
  // Firebase or Supabase used only for data is not an account system
  hasNot(ids(scan({ ...READY, 'index.html': PAGE(''), 'package.json': '{"dependencies":{"firebase":"10"}}' })), 'no-terms-page');
});

test('heavy-image', () => {
  const big = 'x'.repeat(600 * 1024);
  const found = scan({ ...READY, 'index.html': PAGE(''), 'public/hero.jpg': big, 'docs/screenshot.png': big, 'public/small.png': 'x' });
  assert.deepEqual(found.filter((f) => f.id === 'heavy-image').map((f) => f.file), ['public/hero.jpg']);
  hasNot(ids(scan({ 'lib.js': '', 'assets/big.png': big })), 'heavy-image'); // not a website
});

test('broken-link', () => {
  const site = { ...READY, 'about.html': PAGE(''), 'img/bar.webp': '', 'menu/index.html': PAGE('') };
  const links = (body) => scan({ ...site, 'index.html': PAGE(body) }).filter((f) => f.id === 'broken-link').map((f) => f.snippet);
  assert.deepEqual(links('<a href="about.html">About</a> <a href="/menu/">Menu</a> <a href="/about">About</a> <img src="img/bar.webp" alt="The bar">'), []);
  assert.equal(links('<a href="contact.html">Contact</a>').length, 1);
  assert.equal(links('<img src="img/Bar.webp" alt="The bar">').length, 1); // case matters once it is on a Linux host
  assert.equal(links('<a href="/events">Events</a>').length, 1);
  assert.deepEqual(links('<a href="https://x.com/">X</a> <a href="#menu">Menu</a> <a href="mailto:a@tequi.la">Mail</a> <a href="{{ url }}">T</a>'), []);
  // in a one-page app an address with no extension is a route
  const spa = scan({ ...READY, 'index.html': PAGE('<a href="/dashboard">Go</a>') }).filter((f) => f.id === 'broken-link');
  assert.deepEqual(spa, []);
  // a site generator builds its own addresses
  assert.deepEqual(scan({ ...site, '_config.yml': 'title: x', 'index.html': PAGE('<a href="contact.html">C</a>') }).filter((f) => f.id === 'broken-link'), []);
});

test('form-no-validation', () => {
  const run = (form, script = '') => new Set(lintSite([{ path: 'index.html', text: PAGE(form + script) }]).map((f) => f.id));
  has(run('<form method="post" action="https://formspree.io/f/x"><input name="name"><textarea name="msg"></textarea><button type="submit">Send</button></form>'), 'form-no-validation');
  hasNot(run('<form method="post"><input name="name" required><textarea name="msg"></textarea></form>'), 'form-no-validation');
  hasNot(run('<form method="post"><input name="name"><input type="email" name="email"></form>'), 'form-no-validation');
  hasNot(run('<form action="/search"><input name="q"><input name="near"></form>'), 'form-no-validation'); // a GET form is a search
  hasNot(run('<form method="post" novalidate><input name="a"><input name="b"></form>'), 'form-no-validation');
  hasNot(run('<form method="post" id="f"><input name="a"><input name="b"></form>', '<script>f.addEventListener("submit", check)</script>'), 'form-no-validation');
  hasNot(run('<form method="post"><input name="a"></form>'), 'form-no-validation'); // one field
});

test('relative-og-image', () => {
  const run = (head) => new Set(lintSite([{ path: 'index.html', text: PAGE('', head) }]).map((f) => f.id));
  has(run('<meta property="og:image" content="/og.png">'), 'relative-og-image');
  has(run('<meta name="twitter:image" content="img/card.png">'), 'relative-og-image');
  hasNot(run('<meta property="og:image" content="https://tequi.la/og.png">'), 'relative-og-image');
});

test('public-env-secret', () => {
  const hits = (path, text) => publicEnvSecret.check({ path, text }).map((f) => f.snippet);
  assert.deepEqual(hits('.env.example', 'VITE_OPENAI_API_KEY=\nNEXT_PUBLIC_SUPABASE_ANON_KEY=x\nNEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY=\nVITE_OPENAI_BASE_URL=x\nNEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY=x\n'),
    ['VITE_OPENAI_API_KEY', 'NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY']);
  assert.deepEqual(hits('src/chat.ts', 'const key = import.meta.env.VITE_ANTHROPIC_API_KEY; const maps = import.meta.env.VITE_GOOGLE_MAPS_KEY;'), ['VITE_ANTHROPIC_API_KEY']);
  assert.deepEqual(hits('vite.config.ts', "define: { 'process.env.GEMINI_API_KEY': JSON.stringify(env.GEMINI_API_KEY), 'process.env.MAPS_API_KEY': JSON.stringify(env.MAPS) }"), ['vite.config define: GEMINI_API_KEY']);
  assert.deepEqual(hits('server/db.ts', 'const url = process.env.DATABASE_URL'), []);
  assert.deepEqual(hits('.env', 'NEXT_PUBLIC_STRIPE_SK=\nNEXT_PUBLIC_STRIPE_PK=\nNEXT_PUBLIC_TASK_SKIP=1\n'), ['NEXT_PUBLIC_STRIPE_SK']);
  // next.config's env puts a name into the bundle with no prefix; serverRuntimeConfig and a comment don't
  assert.deepEqual(hits('next.config.js', 'module.exports = { env: { APP_URL: "x", STRIPE_SECRET_KEY: process.env.STRIPE_SECRET_KEY, STRIPE_PUBLISHABLE_KEY: "pk" } }'), ['next.config env: STRIPE_SECRET_KEY']);
  assert.deepEqual(hits('next.config.mjs', 'export default { // env: { JWT_SECRET: 1 }\n  serverRuntimeConfig: { JWT_SECRET: process.env.JWT_SECRET } }'), []);
});

test('secret-in-code knows Supabase secret and service_role keys', () => {
  const jwt = (claims) => ['{"alg":"HS256","typ":"JWT"}', JSON.stringify(claims)].map((p) => Buffer.from(p).toString('base64url')).join('.') + '.' + 'Qm9vT2s4ZlR3UnBYc0xtTnZiQ2RFZkdoSWpLbE1u';
  const kinds = (text) => secretInCode.check({ path: 'src/supabase.js', text }).map((f) => f.snippet.split(':')[0]);
  assert.deepEqual(kinds(`createClient(url, "${jwt({ iss: 'supabase', ref: 'qwertyuiopasdfgh', role: 'service_role', iat: 1700000000 })}")`), ['Supabase service_role key']);
  assert.deepEqual(kinds(`createClient(url, "${jwt({ iss: 'supabase', ref: 'qwertyuiopasdfgh', role: 'anon', iat: 1700000000 })}")`), []);
  assert.deepEqual(kinds(`createClient(url, "${jwt({ iss: 'supabase-demo', role: 'service_role', exp: 1983812996 })}")`), []);
  assert.deepEqual(kinds('const k = "sb_secret_' + 'N7q2Lk9PzR4tW8mX1vB6cY3d"'), ['Supabase secret key']);
});

test('the launch preset runs the launch checks and leaves the look rules out', () => {
  const found = ids(scan({ 'index.html': PAGE('<h3>🚀 Fast</h3><a href="nope.html">x</a><a href="about.html">a</a>'), 'about.html': PAGE(''), '.env.example': 'VITE_OPENAI_API_KEY=\n' }, '--preset', 'launch'));
  for (const id of ['no-favicon', 'no-404-page', 'robots-sitemap', 'broken-link', 'public-env-secret']) has(found, id);
  hasNot(found, 'emoji-icon');
});

test('siteRoot says a library is not a website', () => {
  assert.equal(siteRoot([{ path: 'examples/a.html', size: 1 }, { path: 'index.js', size: 1 }], () => null), null);
  assert.ok(siteRoot([{ path: 'client/index.html', size: 1 }], () => null).website);
  assert.ok(siteRoot([{ path: 'astro.config.mjs', size: 1 }], () => null).website);
});
