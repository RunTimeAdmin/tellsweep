// The look-and-copy rules on React components (src/site-jsx.mjs).
// tellsweep-ok-file filler-copy slop-copy: the tests feed these phrases to the rules
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lintJsx, jsxText } from '../src/site-jsx.mjs';
import { lint } from '../src/engine.mjs';

const ids = (text, path = 'src/Hero.tsx') => lintJsx([{ path, text }]).map((f) => f.id);

test('jsxText keeps the words between tags and in alt, title and aria-label, and drops code', () => {
  const t = 'const n = a < b;\nexport const A = () => <p title="Read me">Hello {name}, welcome</p>;\nfunction f(m: Map<string, Item>) { return m; }';
  const v = jsxText(t);
  assert.equal(v.length, t.length);
  assert.match(v, /Read me/); assert.match(v, /Hello\s+, welcome/);
  assert.doesNotMatch(v, /return|const|name/);
});

test('copy rules read JSX text', () => {
  assert.ok(ids('<h2>Unlock seamless invoicing</h2>').includes('slop-copy'));
  assert.ok(ids('<p>Lorem ipsum dolor sit amet</p>').includes('filler-copy'));
  assert.ok(ids('<p>Ship 10x faster.</p>').includes('invented-metric'));
  assert.ok(ids('<span>Trusted by 10,000+ teams</span>').includes('unverified-claim'));
  assert.ok(ids('<b>Only 3 spots left</b>').includes('fake-urgency'));
  assert.deepEqual(ids('<p>Send invoices on a schedule.</p>'), []);
  assert.deepEqual(ids('const unlock = () => vault.unlock();\nreturn <p>Locked</p>;'), []); // code, not copy
});

test('numbered-eyebrow and scroll-cue read JSX text', () => {
  assert.ok(ids('<span>01 · Select ECU</span><h2>ECU</h2><span>02 · Recent logs</span>').includes('numbered-eyebrow'));
  assert.ok(ids('<p>01 / About you</p><p>02 / Product</p>').includes('numbered-eyebrow'));
  assert.deepEqual(ids('<span>01 · Only one</span>'), []);
  assert.deepEqual(ids('<p>Due 01/02/2024, paid 03/04/2024</p>'), []);
  assert.ok(ids('<span className="cue">Scroll to explore</span>').includes('scroll-cue'));
  assert.ok(ids('<span>Scroll down ↓</span>').includes('scroll-cue'));
  assert.deepEqual(ids('<p>Scroll down to the settings panel.</p>'), []);
});

test('emoji-icon and inline style gradients', () => {
  assert.ok(ids('<h3>🚀 Fast</h3>').includes('emoji-icon'));
  assert.ok(ids('<span className="feature-icon">🎯</span>').includes('emoji-icon'));
  assert.deepEqual(ids('<p>We went to the launch 🚀</p>'), []);
  assert.ok(ids('<div style={{ background: "linear-gradient(135deg, #7c3aed, #4f46e5)" }} />').includes('purple-gradient'));
  assert.ok(ids("<div style={{ backgroundImage: 'linear-gradient(90deg, #3b82f6, #06b6d4)' }} />").includes('trust-gradient'));
  assert.deepEqual(ids('<div style={{ background: "#7c3aed" }} />'), []);
});

test('tests, stories and fixtures are skipped; waivers work; lint() sends .jsx and .tsx only', () => {
  assert.deepEqual(ids('<p>Lorem ipsum</p>', 'src/Card.stories.tsx'), []);
  assert.deepEqual(ids('<p>Lorem ipsum</p>', 'src/__tests__/Card.tsx'), []);
  assert.deepEqual(ids('{/* tellsweep-ok slop-copy: a real door is unlocked here */}\n<p>Unlock the door</p>'), []);
  assert.ok(lint([{ path: 'a.jsx', text: '<p>Lorem ipsum</p>' }]).some((f) => f.id === 'filler-copy' && f.severity === 'P0'));
  assert.ok(!lint([{ path: 'a.js', text: 'x = "<p>Lorem ipsum</p>"' }]).some((f) => f.id === 'filler-copy'));
});
