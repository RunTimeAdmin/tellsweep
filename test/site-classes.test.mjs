// The look rules on Tailwind class lists in components and HTML (src/site-classes.mjs).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lintClasses, classLists } from '../src/site-classes.mjs';
import { lint } from '../src/engine.mjs';

const ids = (text, path = 'src/Hero.tsx') => lintClasses([{ path, text }]).map((f) => f.id);
const has = (text, id, path) => assert.ok(ids(text, path).includes(id), `expected ${id} in ${text}, got ${ids(text, path).join(', ') || 'nothing'}`);
const hasNot = (text, id, path) => assert.ok(!ids(text, path).includes(id), `did not expect ${id} in ${text}`);

test('class lists are read from attributes and class helpers, without variant prefixes', () => {
  const lists = classLists('<div className="md:bg-indigo-600 !p-4" />\n<p className={`text-sm ${x}`}>\ncn("rounded", cond && "hover:shadow-lg")');
  assert.deepEqual(lists.map((l) => l.classes), [['bg-indigo-600', 'p-4'], ['text-sm', '${x}'].filter((c) => /^-?[a-z]/.test(c)), ['rounded'], ['shadow-lg']]);
});

test('purple-gradient', () => {
  has('<section className="bg-gradient-to-r from-purple-600 to-indigo-600">', 'purple-gradient');
  has('<div class="bg-linear-to-br from-slate-900 via-violet-900 to-slate-900">', 'purple-gradient', 'index.html');
  has('<div :class="\'bg-gradient-to-b from-indigo-500 to-pink-500\'">', 'purple-gradient', 'App.vue');
  hasNot('<section className="bg-gradient-to-r from-amber-500 to-orange-600">', 'purple-gradient');
  hasNot('<span className="text-purple-600">', 'purple-gradient'); // a color, not a gradient
});

test('trust-gradient', () => {
  has('<div className="bg-gradient-to-r from-blue-600 to-cyan-500">', 'trust-gradient');
  hasNot('<div className="bg-gradient-to-r from-blue-600 to-blue-800">', 'trust-gradient');
});

test('gradient-text', () => {
  has('<h1 className="bg-gradient-to-r from-amber-500 to-red-500 bg-clip-text text-transparent">', 'gradient-text');
  hasNot('<h1 className="bg-clip-text">', 'gradient-text');
});

test('no ai-default-indigo on classes: human Tailwind code uses indigo as its default too', () => {
  hasNot('<button className="bg-indigo-600 hover:bg-indigo-700 text-white">', 'ai-default-indigo');
  assert.deepEqual(ids('<div className="bg-gradient-to-r from-indigo-600 to-purple-600">'), ['purple-gradient']);
});

test('left-accent-card', () => {
  has('<div className="rounded-lg border-l-4 border-blue-500 bg-white p-4">', 'left-accent-card');
  has('<div className="rounded-xl border-l-4 border-l-emerald-500">', 'left-accent-card');
  hasNot('<div className="border-l-4 border-blue-500 p-4">', 'left-accent-card'); // square: a blockquote
  hasNot('<div className="rounded-lg border-l-4 border-gray-200">', 'left-accent-card'); // a neutral divider
  hasNot('<div className="rounded-lg border-l border-blue-500">', 'left-accent-card'); // 1px
});

test('glow-shadow', () => {
  has('<div className="shadow-lg shadow-indigo-500/50">', 'glow-shadow');
  hasNot('<div className="shadow-lg shadow-black/10">', 'glow-shadow');
  hasNot('<div className="shadow-xl">', 'glow-shadow');
});

test('waivers, lines and the engine', () => {
  const text = 'export const Hero = () => (\n  // tellsweep-ok purple-gradient: the brand is purple on purpose\n  <section className="bg-gradient-to-r from-purple-600 to-pink-500" />\n);\n<b className="shadow-lg shadow-violet-500/40" />';
  const found = lintClasses([{ path: 'Hero.jsx', text }]);
  assert.deepEqual(found.map((f) => `${f.id}:${f.line}`), ['glow-shadow:5']);
  assert.equal(found[0].severity, 'P2');
  // lint() sends components and HTML here, and nothing else
  const card = '<div class="rounded-lg border-l-4 border-sky-500" />';
  assert.ok(lint([{ path: 'a.svelte', text: card }]).some((f) => f.id === 'left-accent-card'));
  assert.ok(!lint([{ path: 'a.md', text: card }]).some((f) => f.id === 'left-accent-card'));
});

test('transition-all, once a file', () => {
  has('<a className="rounded transition-all duration-200">', 'transition-all');
  hasNot('<a className="rounded transition-colors">', 'transition-all');
  hasNot('<a className="rounded transition">', 'transition-all'); // Tailwind's transition names its properties
  assert.equal(ids('<a className="transition-all" />\n<b className="transition-all" />').length, 1);
});

test('hover-scale: a lift on hover, not on a button', () => {
  has('<div className="rounded-xl transition hover:scale-105">', 'hover-scale');
  has('<div className="hover:-translate-y-1 hover:shadow-lg">', 'hover-scale');
  has('<div className="md:hover:scale-[1.02]">', 'hover-scale');
  has('cn("rounded-lg hover:scale-110", active && "ring")', 'hover-scale');
  hasNot('<button className="hover:scale-105">Go</button>', 'hover-scale');
  hasNot('<Button className="hover:scale-105">Go</Button>', 'hover-scale');
  hasNot('<a role="button" className="hover:scale-105">Go</a>', 'hover-scale');
  hasNot('<div className="btn hover:scale-105">', 'hover-scale');
  hasNot('<img className="group-hover:scale-110" />', 'hover-scale'); // a zoom inside a card
  hasNot('<div className="hover:scale-100 active:scale-95">', 'hover-scale');
  hasNot('<div className="scale-105">', 'hover-scale');
});

test('decorative-pulse: a loop that never stops, unless it is loading', () => {
  has('<span className="animate-pulse rounded-full px-3">New</span>', 'decorative-pulse');
  has('<span className="h-2 w-2 animate-ping rounded-full bg-violet-400" />', 'decorative-pulse');
  hasNot('<div className="h-4 w-full animate-pulse rounded bg-muted" />', 'decorative-pulse', 'src/components/ui/skeleton.tsx');
  hasNot('<div className="h-4 animate-pulse rounded bg-muted" aria-busy="true" />', 'decorative-pulse');
  hasNot('<span className="animate-pulse">Loading…</span>', 'decorative-pulse');
  hasNot('<svg className="animate-spin h-5 w-5" />', 'decorative-pulse');
  // a placeholder-* class on the field next door doesn't make the button a loading state
  has('<input className="placeholder-violet-300" />\n<button className="animate-pulse rounded-full">New order</button>', 'decorative-pulse');
});

test('few-weights counts the font-* utilities', () => {
  const page = { path: 'index.html', text: '<style>body{font-family:Inter}</style><h1 class="font-black">A</h1><p class="font-medium font-[650]">b</p>' };
  const few = lint([page]).find((f) => f.id === 'few-weights');
  assert.equal(few, undefined, `font-black, font-medium and font-[650] are three more weights than 400: ${few?.snippet}`);
  const bold = { path: 'index.html', text: '<style>body{font-family:Inter}</style><h1 class="font-bold">A</h1>' };
  assert.match(lint([bold]).find((f) => f.id === 'few-weights').snippet, /400, 700/);
});
