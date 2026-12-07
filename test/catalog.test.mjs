// Checks on the rule catalog itself, so that every rule a contributor adds is well formed, documented and tested.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RULES, SITE_RULES, fileRules, ruleProblems, lintFiles, lint, fixFiles } from '../src/engine.mjs';
import { waivers, hasReason } from '../src/waivers.mjs';
import { SITE_LOOK } from '../src/site.mjs';

const here = dirname(fileURLToPath(import.meta.url)), top = join(here, '..');
const table = readFileSync(join(top, 'docs', 'what-it-catches.md'), 'utf8');
const tests = readdirSync(here).filter((n) => n.endsWith('.test.mjs')).map((n) => readFileSync(join(here, n), 'utf8')).join('\n');

test('every rule in src/rules/ is well formed', () => {
  for (const r of fileRules) assert.deepEqual(ruleProblems(r), [], `rule ${r?.id}`);
});

test('every rule file is listed in src/rules/index.mjs', () => {
  const files = readdirSync(join(top, 'src', 'rules')).filter((n) => n.endsWith('.mjs') && n !== 'index.mjs').map((n) => n.slice(0, -4)).sort();
  assert.deepEqual(files, fileRules.map((r) => r.id).sort(), 'each src/rules/<id>.mjs should be imported in index.mjs, and named after its id');
});

test('rule ids are unique', () => {
  const ids = [...Object.keys(SITE_RULES), ...fileRules.map((r) => r.id)];
  assert.deepEqual(ids.filter((id, i) => ids.indexOf(id) !== i), []);
});

test('every rule is in the table in docs/what-it-catches.md', () => {
  for (const id of Object.keys(RULES)) assert.ok(table.includes(`| \`${id}\` |`), `add a row for ${id} to docs/what-it-catches.md`);
});

test('every rule has a test that names it', () => {
  for (const id of Object.keys(RULES)) assert.ok(tests.includes(`'${id}'`), `add a test for ${id}`);
});

/* the engine, with a rule made up for the test */
const shout = {
  id: 'test-shout', severity: 'P1', category: 'prose', since: '0.8.0', what: 'A line in capitals.', fix: 'Write it in sentence case.', files: /\.md$/i,
  check: (file) => [...file.text.matchAll(/^[A-Z ]{8,}$/gm)].map((m) => ({ at: m.index, snippet: m[0] })),
};

test('ruleProblems explains what a rule is missing', () => {
  assert.deepEqual(ruleProblems(shout), []);
  const bad = ruleProblems({ id: 'Shout', severity: 'P5', files: '*.md' });
  assert.equal(bad.length, 8);
  assert.ok(bad.some((p) => /category/.test(p)) && bad.some((p) => /since/.test(p)));
});

test('lintFiles runs a rule on the files it asks for, with line numbers', () => {
  const files = [{ path: 'README.md', text: 'intro\nTHIS IS LOUD\n' }, { path: 'a.txt', text: 'THIS IS LOUD' }];
  assert.deepEqual(lintFiles(files, { rules: [shout] }), [{ severity: 'P1', id: 'test-shout', file: 'README.md', line: 2, snippet: 'THIS IS LOUD' }]);
});

test('deslop-ok keeps a finding from a rule in src/rules/ as well', () => {
  const files = [{ path: 'a.md', text: '<!-- deslop-ok test-shout: a real heading -->\nTHIS IS LOUD\nTHIS TOO IS LOUD\n' }];
  assert.deepEqual(lintFiles(files, { rules: [shout] }).map((f) => f.line), [3]);
  const now = [{ path: 'a.md', text: 'THIS IS LOUD <!-- tellsweep-ok test-shout -->\nTHIS TOO IS LOUD\n\nLOUD AGAIN HERE\n' }];
  assert.deepEqual(lintFiles(now, { rules: [shout] }).map((f) => f.line), [4]);
});

test('tellsweep-ok-file keeps the rules it names in the whole file', () => {
  const files = [{ path: 'a.md', text: 'THIS IS LOUD\n\n\nTHIS TOO IS LOUD\n<!-- tellsweep-ok-file test-shout: a list of tells -->\n' }];
  assert.deepEqual(lintFiles(files, { rules: [shout] }), []);
});

test('lint sends only HTML and CSS to the site checks, and sorts P0 first', () => {
  const files = [{ path: 'a.md', text: 'THIS IS LOUD' }, { path: 'a.css', text: '.x { background: #4f46e5; }' }];
  const found = lint(files, { rules: [shout] });
  assert.deepEqual(found.map((f) => f.id).slice(0, 2), ['ai-default-indigo', 'test-shout']);
});

test('waivers read the reason after the rule names', () => {
  const w = (text) => waivers([{ path: 'a', text }])[0];
  assert.deepEqual(w('/* tellsweep-ok gradient-text: the house neon fade */').ids, ['gradient-text']);
  assert.equal(w('/* tellsweep-ok gradient-text: the house neon fade */').reason, 'the house neon fade');
  assert.equal(w('// deslop-ok emoji-log -- the CLI output is branded').reason, 'the CLI output is branded');
  assert.equal(w('<!-- tellsweep-ok slop-copy --> more text').reason, '');
  assert.equal(w('x(\'/* tellsweep-ok a-b */\'), \'c-d\');').reason, ''); // the reason ends with the comment
  assert.ok(hasReason(w('# tellsweep-ok-file a-b: lists tells on purpose')));
  assert.ok(!hasReason(w('# tellsweep-ok a-b: ok')));
  assert.ok(!hasReason(w('# tellsweep-ok a-b, c-d')));
});

test('requireReason: a waiver without a reason keeps nothing and is a waiver-no-reason finding', () => {
  const files = [{ path: 'a.md', text: '<!-- tellsweep-ok test-shout -->\nTHIS IS LOUD\n\n<!-- tellsweep-ok test-shout: a real heading -->\nLOUD WITH A REASON\n' }];
  assert.deepEqual(lint(files, { rules: [shout] }).map((f) => f.id), []);
  const strict = lint(files, { rules: [shout], requireReason: true });
  assert.deepEqual(strict.map((f) => [f.id, f.line]), [['waiver-no-reason', 1], ['test-shout', 2]]);
  // the site checks follow it too
  const css = [{ path: 'a.css', text: '/* tellsweep-ok ai-default-indigo */\n.x { background: #4f46e5; }\n' }];
  assert.deepEqual(lint(css).map((f) => f.id), []);
  assert.deepEqual(lint(css, { requireReason: true }).map((f) => f.id).sort(), ['ai-default-indigo', 'waiver-no-reason']);
  const reasoned = [{ path: 'a.css', text: '/* tellsweep-ok ai-default-indigo: the brand colour since 2015 */\n.x { background: #4f46e5; }\n' }];
  assert.deepEqual(lint(reasoned, { requireReason: true }), []);
  // a file of tests about waivers can pass the check itself, with a reason
  const tests = [{ path: 'b.md', text: '<!-- tellsweep-ok-file waiver-no-reason: tests of bare waivers -->\n<!-- tellsweep-ok test-shout -->\nTHIS IS LOUD\n' }];
  assert.deepEqual(lint(tests, { rules: [shout], requireReason: true }).map((f) => f.id), ['test-shout']);
});

test('fixFiles under requireReason cleans what a bare waiver no longer keeps', () => {
  const files = [{ path: 'a.md', text: 'Text.\n\n<!-- tellsweep-ok chat-signoff -->\nI hope this helps!\n' }];
  assert.deepEqual(fixFiles(files), []);
  assert.equal(fixFiles(files, { requireReason: true }).length, 1);
});

test('every look-signal site rule is a site rule', () => {
  for (const id of SITE_LOOK) assert.ok(SITE_RULES[id], `SITE_LOOK names ${id}, which is not in SITE_RULES`);
});
