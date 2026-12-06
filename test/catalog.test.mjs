// Checks on the rule catalog itself, so that every rule a contributor adds is well formed, documented and tested.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RULES, SITE_RULES, fileRules, ruleProblems, lintFiles, lint } from '../src/engine.mjs';

const here = dirname(fileURLToPath(import.meta.url)), top = join(here, '..');
const readme = readFileSync(join(top, 'README.md'), 'utf8');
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

test('every rule is in the README table', () => {
  for (const id of Object.keys(RULES)) assert.ok(readme.includes(`| \`${id}\` |`), `add a row for ${id} to the README table`);
});

test('every rule has a test that names it', () => {
  for (const id of Object.keys(RULES)) assert.ok(tests.includes(`'${id}'`), `add a test for ${id}`);
});

/* the engine, with a rule made up for the test */
const shout = {
  id: 'test-shout', severity: 'P1', what: 'A line in capitals.', fix: 'Write it in sentence case.', files: /\.md$/i,
  check: (file) => [...file.text.matchAll(/^[A-Z ]{8,}$/gm)].map((m) => ({ at: m.index, snippet: m[0] })),
};

test('ruleProblems explains what a rule is missing', () => {
  assert.deepEqual(ruleProblems(shout), []);
  const bad = ruleProblems({ id: 'Shout', severity: 'P5', files: '*.md' });
  assert.equal(bad.length, 6);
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
