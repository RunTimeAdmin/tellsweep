// The review features: waiver owner= and expires= with --list-waivers, the Markdown summary (--format markdown,
// --summary-output) and --fix --diff.
// tellsweep-ok-file chat-preamble chat-signoff emoji-log waiver-expired waiver-no-reason: the tests feed these examples to the CLI
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lint, fixFiles, RULE_INFO } from '../src/engine.mjs';
import { waivers, hasReason, isExpired, validDate } from '../src/waivers.mjs';
import { markdown } from '../src/report-formats.mjs';
import { unifiedDiff } from '../src/diff.mjs';

const cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'tellsweep.mjs');
const home = mkdtempSync(join(tmpdir(), 'tellsweep-home-')), gitconfig = join(home, 'gitconfig');
writeFileSync(gitconfig, '');
const env = { ...process.env, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: gitconfig };
delete env.GITHUB_STEP_SUMMARY;
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', env });
const git = (dir, ...args) => spawnSync('git', ['-C', dir, '-c', 'user.email=t@example.com', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8', env });
const hasGit = spawnSync('git', ['--version']).status === 0;
const dirs = [];
process.on('exit', () => { for (const d of [home, ...dirs]) rmSync(d, { recursive: true, force: true }); });

/* a folder of files, a git checkout when git is there */
function folder(files) {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-review-'));
  dirs.push(dir);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  if (hasGit) { git(dir, 'init', '-q', '-b', 'main'); git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'start'); }
  return dir;
}

const PAST = '2001-01-01', FUTURE = '2999-12-31';
const w = (text) => waivers([{ path: 'a', text }])[0];

test('waivers read owner= and expires= and keep them out of the reason', () => {
  const both = w(`// tellsweep-ok emoji-log: the launch banner stays; owner=@web-team expires=${FUTURE}`);
  assert.deepEqual([both.reason, both.owner, both.expires], ['the launch banner stays', '@web-team', FUTURE]);
  const reasonOnly = w('// tellsweep-ok emoji-log: the launch banner stays');
  assert.deepEqual([reasonOnly.reason, reasonOnly.owner, reasonOnly.expires], ['the launch banner stays', null, null]);
  const ownerOnly = w('<!-- tellsweep-ok slop-copy owner=dana -->');
  assert.deepEqual([ownerOnly.reason, ownerOnly.owner, ownerOnly.expires], ['', 'dana', null]);
  const expiryOnly = w(`/* tellsweep-ok gradient-text: the house neon fade expires=${FUTURE} */`);
  assert.deepEqual([expiryOnly.reason, expiryOnly.owner, expiryOnly.expires], ['the house neon fade', null, FUTURE]);
  // the three-word check reads the words, not the fields
  assert.ok(!hasReason(w(`# tellsweep-ok emoji-log: ok; owner=@a expires=${FUTURE}`)));
  assert.ok(hasReason(w(`# tellsweep-ok emoji-log: kept for the brand; owner=@a`)));
  // a waiver without the fields reads exactly as before
  assert.equal(w('// tellsweep-ok emoji-log: plain reason;').reason, 'plain reason;');
});

test('expires= lapses after its day, and a date that is not a date counts as lapsed', () => {
  assert.ok(isExpired(w(`// tellsweep-ok emoji-log: a b c expires=${PAST}`)));
  assert.ok(!isExpired(w(`// tellsweep-ok emoji-log: a b c expires=${FUTURE}`)));
  assert.ok(!isExpired(w('// tellsweep-ok emoji-log: a b c expires=2026-06-30'), '2026-06-30'), 'the last day still counts');
  assert.ok(isExpired(w('// tellsweep-ok emoji-log: a b c expires=2026-06-30'), '2026-07-01'));
  assert.ok(!isExpired(w('// tellsweep-ok emoji-log: a b c')), 'no date, no lapse');
  for (const bad of ['soon', '2026-02-30', '2026-13-01', '26-01-01', '']) assert.ok(isExpired(w(`// tellsweep-ok emoji-log: a b c expires=${bad}`)), bad);
  assert.ok(validDate('2028-02-29') && !validDate('2027-02-29'));
});

test('an expired waiver keeps nothing and is a waiver-expired finding (P1), with or without --require-reason', () => {
  const file = (date) => [{ path: 'app.js', text: `console.log("🚀 up"); // tellsweep-ok emoji-log: the launch banner; owner=@web expires=${date}\n` }];
  assert.deepEqual(lint(file(FUTURE)), []);
  for (const requireReason of [false, true]) {
    const found = lint(file(PAST), { requireReason });
    assert.deepEqual(found.map((f) => [f.severity, f.id, f.line]).sort(), [['P1', 'emoji-log', 1], ['P1', 'waiver-expired', 1]]);
    assert.match(found.find((f) => f.id === 'waiver-expired').snippet, /^expired 2001-01-01: tellsweep-ok emoji-log/);
  }
  const typo = lint([{ path: 'app.js', text: 'console.log("🚀 up"); // tellsweep-ok emoji-log: the launch banner expires=next-week\n' }]);
  assert.match(typo.find((f) => f.id === 'waiver-expired').snippet, /expires=next-week is not a date/);
  // the site checks follow it too
  const css = [{ path: 'a.css', text: `/* tellsweep-ok ai-default-indigo: the brand colour since 2015 expires=${PAST} */\n.x { background: #4f46e5; }\n` }];
  assert.deepEqual(lint(css).map((f) => f.id).sort(), ['ai-default-indigo', 'waiver-expired']);
  // a file about waivers can keep the finding itself, with a reason
  const kept = [{ path: 'b.js', text: `// tellsweep-ok-file waiver-expired: tests of lapsed waivers\n${file(PAST)[0].text}` }];
  assert.deepEqual(lint(kept).map((f) => f.id), ['emoji-log']);
  // a lapsed waiver no longer holds debris back from --fix
  const signoff = (date) => [{ path: 'a.md', text: `Text.\n\n<!-- tellsweep-ok chat-signoff: our sign-off line expires=${date} -->\nI hope this helps!\n` }];
  assert.deepEqual(fixFiles(signoff(FUTURE)), []);
  assert.equal(fixFiles(signoff(PAST)).length, 1);
  assert.equal(RULE_INFO['waiver-expired'].severity, 'P1');
});

test('--list-waivers lists every waiver with its owner, date and status, in text and JSON', () => {
  const dir = folder({
    'app.js': `console.log("🚀 up"); // tellsweep-ok emoji-log: the launch banner; owner=@web expires=${PAST}\n`,
    'lib.js': `console.log("✅ ok"); // tellsweep-ok emoji-log: brand voice in logs owner=@cli expires=${FUTURE}\n`,
    'docs/notes.md': '<!-- tellsweep-ok-file chat-signoff -->\nI hope this helps!\n',
  });
  const json = run(dir, '--list-waivers', '--format', 'json');
  assert.equal(json.status, 0, json.stderr);
  const rows = JSON.parse(json.stdout);
  const prefix = dir.split('\\').join('/');
  assert.deepEqual(rows.map((r) => Object.keys(r)), rows.map(() => ['file', 'line', 'scope', 'rules', 'reason', 'owner', 'expires', 'status']));
  const by = Object.fromEntries(rows.map((r) => [r.file.slice(prefix.length + 1), r]));
  assert.deepEqual(by['app.js'], { file: `${prefix}/app.js`, line: 1, scope: 'line', rules: ['emoji-log'], reason: 'the launch banner', owner: '@web', expires: PAST, status: 'expired' });
  assert.equal(by['lib.js'].status, 'active');
  assert.deepEqual([by['docs/notes.md'].scope, by['docs/notes.md'].owner, by['docs/notes.md'].reason], ['file', null, '']);
  const text = run(dir, '--list-waivers');
  assert.equal(text.status, 0);
  assert.match(text.stdout, /^EXPIRED {2}.*app\.js:1 {2}emoji-log {2}owner=@web expires=2001-01-01 {2}the launch banner$/m);
  assert.match(text.stdout, /3 waivers: 1 expired, 1 without owner=, 1 without expires=, 1 without a reason\./);
  assert.equal(run(dir, '--list-waivers', '--fix').status, 2);
});

const finding = (severity, id, file, line, snippet) => ({ severity, id, file, line, snippet });

test('markdown: counts by level, a rule table, the first findings, and what was left out', () => {
  const scans = [{ target: '.', prefix: '.', files: 3, findings: [
    finding('P0', 'chat-preamble', 'README.md', 1, 'Certainly! Here is the README'),
    finding('P1', 'emoji-log', 'app.js', 4, 'console.log("🚀'),
    finding('P2', 'em-dash', 'docs/a.md', 2, 'fast — and cheap'),
  ] }];
  const md = markdown(scans, RULE_INFO, { version: '9.9.9', failOn: 'P1', failing: true, docs: 'https://example.com/rules.md' });
  assert.match(md, /^## tellsweep: 3 findings, check failed$/m);
  assert.match(md, /tellsweep 9\.9\.9\. A finding at P1 or worse fails the check\./);
  for (const row of ['| P0 must fix | 1 |', '| P1 should fix | 1 |', '| P2 nice to fix | 1 |', '| Total | 3 in 3 files |']) assert.ok(md.includes(row), row);
  assert.match(md, /\| \[chat-preamble\]\(https:\/\/github\.com\/RunTimeAdmin\/tellsweep\/blob\/main\/docs\/rules\.md#chat-preamble\) \| P0 \| 1 \|/);
  assert.match(md, /\| P1 \| `app\.js:4` \| emoji-log \| `console\.log\("🚀` \|/);
  assert.ok(!/<[a-z]/i.test(md), 'no HTML');
  const capped = markdown(scans, RULE_INFO, { version: '9.9.9', top: 2 });
  assert.match(capped, /### Findings \(the first 2 of 3\)/);
  assert.match(capped, /1 more not shown here/);
  assert.equal((capped.match(/^\| P\d \| `/gm) || []).length, 2);
  const clean = markdown([{ target: 'src', prefix: 'src', files: 4, findings: [], inBaseline: 5 }], RULE_INFO, { version: '9.9.9' });
  assert.match(clean, /^## tellsweep: clean$/m);
  assert.match(clean, /New since the baseline: 0\. Already in the baseline and left out: 5\./);
  assert.ok(!clean.includes('### Findings'));
});

test('markdown: a snippet or file name from the scanned code stays plain text', () => {
  const nasty = '![x](https://evil.example/p.png) <img src=x onerror=alert(1)> | `tick` ``two``';
  const md = markdown([{ target: '.', prefix: '.', files: 1, findings: [finding('P1', 'emoji-log', 'a|b`.js', 1, nasty)] }], RULE_INFO, { version: '1' });
  const row = md.split('\n').find((l) => l.startsWith('| P1 | '));
  // the snippet sits in one code span, fenced past its longest backtick run (and padded, since it ends in one),
  // with its pipes escaped
  assert.ok(row.includes('``` ' + nasty.replace(/\|/g, '\\|') + ' ```'), row);
  assert.ok(row.includes('``a\\|b`.js:1``'), row);
  assert.equal(row.split(/(?<!\\)\|/).length, 6, 'still four cells');
});

test('--format markdown prints the summary with the same exit code as text', () => {
  const dir = folder({ 'README.md': 'Certainly! Here is the README you asked for.\n\n# Tool\n', 'app.js': 'console.log("🚀 up");\n' });
  const md = run(dir, '--format', 'markdown');
  assert.equal(md.status, run(dir).status);
  assert.equal(md.status, 1);
  assert.match(md.stdout, /^## tellsweep: 2 findings, check failed/);
  assert.equal(run(dir, '--format', 'markdown', '--fail-on', 'none').status, 0);
  assert.match(run(dir, '--format', 'xml').stderr, /text, json, github, sarif, junit, markdown or fix-prompt/);
});

test('--summary-output appends a summary and leaves the main report as it was', () => {
  const dir = folder({ 'app.js': 'console.log("🚀 up");\n' });
  const out = join(dir, 'summary.md');
  writeFileSync(out, '# earlier step\n');
  const plain = run(dir, '--format', 'github', '--fail-on', 'P1');
  const r = run(dir, '--format', 'github', '--fail-on', 'P1', '--summary-output', out);
  assert.equal(r.stdout, plain.stdout);
  assert.equal(r.status, plain.status);
  run(dir, '--format', 'github', '--summary-output', out);
  const written = readFileSync(out, 'utf8');
  assert.ok(written.startsWith('# earlier step\n## tellsweep: 1 finding, check failed'), written);
  assert.equal((written.match(/^## tellsweep:/gm) || []).length, 2, 'the second run added to it');
  assert.equal(run(dir, '--summary-output').status, 2);
});

test('unifiedDiff: hunks git can apply, a missing last newline, and a cap', () => {
  assert.deepEqual(unifiedDiff('a', 'x\n', 'x\n'), { text: '', lines: 0, truncated: false });
  const d = unifiedDiff('README.md', 'Certainly! Here you go.\n\n# Tool\n\nIt ships.\n', '# Tool\n\nIt ships.\n');
  assert.equal(d.text, '--- a/README.md\n+++ b/README.md\n@@ -1,5 +1,3 @@\n-Certainly! Here you go.\n-\n # Tool\n \n It ships.\n');
  const eof = unifiedDiff('a', 'one\ntwo', 'one\ntwo\n');
  assert.equal(eof.text, '--- a/a\n+++ b/a\n@@ -1,2 +1,2 @@\n one\n-two\n\\ No newline at end of file\n+two\n');
  const long = Array.from({ length: 500 }, (_, i) => `line ${i}`).join('\n') + '\n';
  const cut = unifiedDiff('a', long, long.replace(/line (\d*[05])\n/g, ''), { maxLines: 50 });
  assert.ok(cut.truncated && cut.lines > 50);
  assert.equal(cut.text.split('\n').length, 52);
  assert.match(cut.text, /\.\.\. diff truncated: \d+ more lines\n$/);
  // two changes far apart are two hunks
  const far = unifiedDiff('a', long, long.replace('line 10\n', '').replace('line 400\n', ''));
  assert.equal((far.text.match(/^@@/gm) || []).length, 2);
  assert.match(far.text, /^@@ -8,7 \+8,6 @@$/m);
});

test('--fix --diff shows the change; with --dry-run nothing is written', { skip: !hasGit }, () => {
  const readme = 'Certainly! Here is the README you asked for.\n\n# Tool\n\nIt ships fast.\n';
  const dir = folder({ 'README.md': readme, 'notes.md.bak': 'old notes\n' });
  const plain = run(dir, '--fix', '--dry-run');
  assert.ok(!plain.stdout.includes('+++ b/'), 'no diff unless asked');
  const dry = run(dir, '--fix', '--dry-run', '--diff');
  const prefix = dir.split('\\').join('/');
  assert.ok(dry.stdout.includes(`--- a/${prefix}/README.md\n+++ b/${prefix}/README.md\n@@ -1,5 +1,3 @@\n-Certainly! Here is the README you asked for.\n-\n # Tool\n`), dry.stdout);
  assert.ok(dry.stdout.includes(`+++ b/${prefix}/.gitignore\n@@ -0,0 +1,2 @@\n+# AI tool, backup and .env files (tellsweep --fix)\n+/notes.md.bak\n`), dry.stdout);
  assert.ok(dry.stdout.indexOf('+++ b/') < dry.stdout.indexOf('(0 HTML'), 'the diff comes before the report');
  assert.equal(readFileSync(join(dir, 'README.md'), 'utf8'), readme, 'nothing written');
  const json = JSON.parse(run(dir, '--fix', '--dry-run', '--diff', '--json').stdout);
  assert.deepEqual(json[0].diffs.map((d) => [d.file.slice(prefix.length + 1), d.truncated]), [['README.md', false], ['.gitignore', false]]);
  assert.match(json[0].diffs[0].diff, /^-Certainly!/m);
  const real = run(dir, '--fix', '--yes', '--diff');
  assert.match(real.stdout, /^-Certainly! Here is the README you asked for\.$/m);
  assert.equal(readFileSync(join(dir, 'README.md'), 'utf8'), '# Tool\n\nIt ships fast.\n');
  assert.equal(run(dir, '--diff').status, 2, '--diff without --fix is a usage mistake');
});

// fixed in 0.32.0: --rules file discovery, a value-taking option with nothing after it, the audit sheet in
// Markdown, and rules that are off not being run
test('--rules: a team rule reads file types and dotfiles no built-in rule reads', () => {
  const rules = folder({ 'proto.mjs': `export default { id: 'proto-todo', severity: 'P2', what: 'A TODO in a .proto or .teamrc file.', fix: 'Do it.', files: /(?:\\.proto|\\.teamrc)$/, dotfiles: true, check(file) { const at = file.text.indexOf('TODO'); return at < 0 ? [] : [{ at, snippet: 'TODO' }]; } };\n` });
  const dir = folder({ 'schema.proto': 'syntax = "proto3"; // TODO\n', '.teamrc': 'x TODO\n' });
  const r = run('--rules', rules, '--no-config', '--json', dir);
  const found = JSON.parse(r.stdout)[0].findings.filter((f) => f.id === 'proto-todo').map((f) => f.file).sort();
  assert.deepEqual(found, ['.teamrc', 'schema.proto']);
});

test('an option that takes a value, last with nothing after it, exits 2', () => {
  const dir = folder({ 'a.md': 'Fine.\n' });
  for (const opt of ['--format', '--fail-on', '--preset', '--output', '--baseline', '--changed']) {
    const r = run('--no-config', dir, opt);
    assert.equal(r.status, 2, opt);
    assert.match(r.stderr, new RegExp(`${opt} needs a value`));
  }
  assert.equal(run('--no-config', '--fail-on=', dir).status, 2);
});

test('tellsweep audit: the checklist comes with --format markdown; JSON has it as data, and the rest say on stderr it was left out', () => {
  const dir = folder({ 'a.js': 'export const a = 1;\n' });
  const md = run('audit', '--no-config', '--readiness', '--format', 'markdown', dir);
  assert.match(md.stdout, /```text\n[\s\S]*Audit checklist[\s\S]*```/);
  const json = run('audit', '--no-config', '--json', dir);
  assert.equal(JSON.parse(json.stdout)[0].audit.checklist.length, 16);
  assert.equal(json.stderr, '');
  const sarif = run('audit', '--no-config', '--format', 'sarif', dir);
  assert.doesNotThrow(() => JSON.parse(sarif.stdout));
  assert.match(sarif.stderr, /only printed with --format text, markdown or json/);
});

test('a rule that is off is not run (--stats lists only the rules that ran)', () => {
  const dir = folder({ 'server.js': 'app.get("/a", (req, res) => res.send(req.query.q));\n' });
  const stats = (...a) => JSON.parse(run('--no-config', '--stats', '--json', ...a, dir).stdout)[0].stats.rules.filter((x) => x.files).map((x) => x.id);
  const plain = stats(), security = stats('--preset', 'security');
  assert.ok(!plain.includes('sql-string-built') && !plain.includes('cors-wildcard'), plain.join(' '));
  assert.ok(security.includes('sql-string-built'));
  assert.ok(!security.includes('emdash-prose'));
});
