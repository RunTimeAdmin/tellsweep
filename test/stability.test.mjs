// What CI and scripts depend on, held still: the --json report matches tellsweep-report.schema.json (and every field
// it prints is described there), and a renamed rule id keeps working in waivers, configs, baselines and --explain.
// docs/stability.md is the policy these tests hold the code to.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lintFiles } from '../src/engine.mjs';
import { RENAMED, currentId, formerIds } from '../src/renamed.mjs';
import { levelFor, configProblems } from '../src/config.mjs';
import { makeBaseline, baselineFilter } from '../src/report-formats.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const cli = join(root, 'tellsweep.mjs');
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', env: { ...process.env, GIT_CONFIG_NOSYSTEM: '1' } });
const schema = JSON.parse(readFileSync(join(root, 'tellsweep-report.schema.json'), 'utf8'));

/* the part of JSON Schema draft-07 the report schema uses, strict about properties it doesn't describe: a new field in
   the report has to be added to the schema (and so to the docs) before this passes */
function check(value, s, at = '$') {
  const errors = [], type = Array.isArray(value) ? 'array' : value === null ? 'null' : Number.isInteger(value) ? 'integer' : typeof value;
  const types = s.type === undefined ? null : [].concat(s.type);
  if (types && !types.some((t) => t === type || (t === 'number' && type === 'integer'))) return [`${at}: ${type}, expected ${types.join(' or ')}`];
  if (s.enum && !s.enum.includes(value)) errors.push(`${at}: ${JSON.stringify(value)} is not one of ${s.enum.join(', ')}`);
  if (s.pattern && typeof value === 'string' && !new RegExp(s.pattern).test(value)) errors.push(`${at}: ${value} does not match ${s.pattern}`);
  if (s.minimum !== undefined && typeof value === 'number' && value < s.minimum) errors.push(`${at}: ${value} < ${s.minimum}`);
  if (type === 'array' && s.items) value.forEach((v, i) => errors.push(...check(v, s.items, `${at}[${i}]`)));
  if (type === 'object') {
    for (const k of s.required || []) if (!Object.hasOwn(value, k)) errors.push(`${at}: no ${k}`);
    for (const [k, v] of Object.entries(value)) {
      if (!s.properties || !Object.hasOwn(s.properties, k)) errors.push(`${at}.${k}: not in tellsweep-report.schema.json`);
      else errors.push(...check(v, s.properties[k], `${at}.${k}`));
    }
  }
  return errors;
}

test('--json output matches tellsweep-report.schema.json, with --fix --diff, --baseline and --stats too', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-stable-'));
  try {
    const put = (path, text) => { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); };
    put('README.md', 'Certainly! Here is the README you asked for.\n\nThis tool helps you seamlessly delve into logs.\n');
    put('app.js', '// Your code here\nexport const x = 1;\n');
    put('index.html', '<!doctype html><html><body><img src="a.png"></body></html>\n');
    put('.aider.chat.history.md', 'chat\n');
    const reports = [
      run(dir, '--json', '--fail-on', 'none'),
      run(dir, '--json', '--fail-on', 'none', '--fix', '--dry-run', '--diff'),
      run(dir, '--json', '--fail-on', 'none', '--stats'),
      run('--stdin', '--stdin-filename', 'notes.md', '--json', '--fail-on', 'none'),
    ];
    put('server.js', 'app.post("/signup", async (req, res) => { const { role } = req.body; await User.create({ role }); });\napp.get("/orders/:id", async (req, res) => res.json(await Order.findById(req.params.id)));\n');
    const sheets = run('audit', dir, '--no-config', '--compliance', '--readiness', '--json', '--fail-on', 'none');
    rmSync(join(dir, 'server.js'));
    spawnSync(process.execPath, [cli, dir, '--write-baseline', join(dir, 'base.json')], { encoding: 'utf8' });
    put('more.md', 'I hope this helps! Let me know if you have any questions.\n');
    reports.push(run(dir, '--json', '--fail-on', 'none', '--baseline', join(dir, 'base.json')));
    for (const r of [...reports, sheets]) {
      assert.equal(r.status, 0, r.stderr);
      const out = JSON.parse(r.stdout);
      assert.deepEqual(check(out, schema), []);
    }
    const { audit } = JSON.parse(sheets.stdout)[0];
    assert.deepEqual([audit.checklist.length, audit.compliance.length, audit.readiness.items.length], [14, 6, 23]);
    assert.deepEqual([audit.checklist[7].status, audit.checklist[7].findings, audit.checklist[1].status, audit.checklist[1].read], ['findings', 1, 'by hand', ['server.js']]);
    const all = reports.map((r) => JSON.parse(r.stdout)[0]);
    assert.ok(all[0].findings.length >= 3, 'the sample has findings to check');
    assert.ok(all[0].findings.some((f) => f.file === null || f.line === null || f.untrack), 'a finding without a line is covered');
    assert.ok(all[1].diffs && all[1].fixed, '--fix --diff adds fixed and diffs');
    assert.ok(all[2].stats, '--stats adds stats');
    assert.equal(typeof all[4].inBaseline, 'number', '--baseline adds inBaseline');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the schema check catches a field the schema does not describe, and a wrong type', () => {
  assert.deepEqual(check([{ target: '.', files: 1, findings: [], extra: 1 }], schema), ['$[0].extra: not in tellsweep-report.schema.json']);
  assert.equal(check([{ target: '.', files: 1, findings: [{ severity: 'P3', id: 'x-y', file: null, line: null, snippet: '' }] }], schema).length, 1);
});

test('a renamed rule id keeps working in waivers, configs and baselines', () => {
  RENAMED['your-code-here'] = { to: 'stub-comment', since: '9.9.0' };
  try {
    assert.equal(currentId('your-code-here'), 'stub-comment');
    assert.equal(currentId('stub-comment'), 'stub-comment');
    assert.deepEqual(formerIds('stub-comment'), ['your-code-here']);
    const stub = '// Your code here\nexport const x = 1;\n';
    const ids = (text) => lintFiles([{ path: 'app.js', text }]).map((f) => f.id);
    assert.ok(ids(stub).includes('stub-comment'));
    // a waiver written with the old id
    assert.ok(!ids('// tellsweep-ok your-code-here: generated scaffold, filled in by the build\n' + stub).includes('stub-comment'));
    // a config written with the old id: valid, and it sets the level; the new id wins when both are there
    assert.deepEqual(configProblems({ rules: { 'your-code-here': 'off' } }, (id) => id === 'stub-comment'), []);
    assert.equal(levelFor({ rules: { 'your-code-here': 'off' } })('stub-comment', 'app.js'), 'off');
    assert.equal(levelFor({ rules: { 'your-code-here': 'off', 'stub-comment': 'P2' } })('stub-comment', 'app.js'), 'P2');
    assert.equal(levelFor({ overrides: [{ files: ['src/**'], rules: { 'your-code-here': 'P0' } }] })('stub-comment', 'src/a.js'), 'P0');
    // a baseline written before the rename still knows the finding
    const finding = lintFiles([{ path: 'app.js', text: stub }]).find((f) => f.id === 'stub-comment');
    const old = makeBaseline([{ prefix: '.', findings: [{ ...finding, id: 'your-code-here' }] }]);
    assert.equal(baselineFilter(old)(finding, '.'), false, 'known under its old id');
    assert.equal(baselineFilter(old)({ ...finding, snippet: 'something else' }, '.'), true, 'a different finding is still new');
  } finally { delete RENAMED['your-code-here']; }
});

test('rule ids are never reused: no renamed id names a rule that exists now', () => {
  const now = new Set(JSON.parse(run('--list-rules', '--format', 'json').stdout).map((r) => r.id));
  assert.ok(now.has('stub-comment'));
  for (const [old, { to, since }] of Object.entries(RENAMED)) {
    assert.ok(!now.has(old), `${old} was renamed to ${to}; a rule may not take the old name`);
    assert.ok(now.has(to), `${old} points at ${to}, which is not a rule`);
    assert.match(since, /^\d+\.\d+\.\d+$/);
  }
});
