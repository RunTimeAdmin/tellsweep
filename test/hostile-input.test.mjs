// Hostile input, fixed in 0.40.0: diff headers faked in a pull request, files made to be slow, named pipes, standard input
// with no end, and SARIF paths.
// tellsweep-ok-file chat-signoff: the tests feed these examples to the CLI
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lint, lintFiles, fileRules, RULE_INFO } from '../src/engine.mjs';
import { sarif } from '../src/report-formats.mjs';
import { within, eachWithin } from '../src/time-limit.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), cli = join(root, 'tellsweep.mjs');
const home = mkdtempSync(join(tmpdir(), 'tellsweep-home-')), gitconfig = join(home, 'gitconfig');
writeFileSync(gitconfig, '');
const env = { ...process.env, HOME: home, USERPROFILE: home, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: gitconfig };
const runIn = (cwd, args, more = {}) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', env, cwd, timeout: 60_000, ...more });
const git = (dir, ...args) => spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', env });
const hasGit = spawnSync('git', ['--version']).status === 0;
const windows = process.platform === 'win32';
const made = [home];
process.on('exit', () => made.forEach((d) => rmSync(d, { recursive: true, force: true })));
function folder(files) {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-039-'));
  made.push(dir);
  for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); }
  return dir;
}
const KEY = `const k = "${'AKIA'}${'Q3EXAMPLR7TZ2KLM'}";\n`; // in two parts, so no scanner takes this file for a leak
function pullRequest(before, after) {
  const dir = folder(before);
  git(dir, 'init', '-q', '-b', 'main'); git(dir, 'config', 'user.email', 'a@example.com'); git(dir, 'config', 'user.name', 'a');
  git(dir, 'add', '-A'); git(dir, 'commit', '-qm', 'one'); git(dir, 'checkout', '-qb', 'pr');
  for (const [path, text] of Object.entries(after)) writeFileSync(join(dir, path), text);
  git(dir, 'add', '-A');
  return dir;
}
const found = (r) => JSON.parse(r.stdout)[0].findings.filter((f) => f.id === 'secret-in-code').map((f) => `${f.file}:${f.line}`).sort();
/* the keys reported with --staged, then committed and with --changed main */
function bothWays(dir) {
  const staged = found(runIn(dir, ['--staged', '--json', '--no-config']));
  git(dir, 'commit', '-qm', 'two');
  assert.deepEqual(found(runIn(dir, ['--changed', 'main', '--json', '--no-config'])), staged);
  return staged;
}

test('an added line that looks like a diff header hides nothing from --changed and --staged', { skip: !hasGit }, () => {
  const filler = Array.from({ length: 9 }, (_, i) => `// line ${i}\n`).join('');
  const dir = pullRequest({ 'app.js': '// app\n', 'same.js': filler }, {
    'app.js': `// app\n${KEY}`,
    // the header of another file, and one that says this file is gone, with a second hunk below it
    'z.md': '# Notes\n\n++ b/app.js\n++ b/same.js\n@@ -0,0 +1 @@\n',
    'same.js': `++ /dev/null\n${filler}${KEY}`,
  });
  assert.deepEqual(bothWays(dir), ['app.js:2', 'same.js:11']);
});

test('a removed line that looks like a diff header, and a file with no line end, are counted right', { skip: !hasGit }, () => {
  const dir = pullRequest({ 'a.sql': '-- b/old.js\n-- /dev/null\nselect 1', 'b.js': `// b\n${KEY}` }, { 'a.sql': 'select 2', 'b.js': `// b\n${KEY}// c\n${KEY.trim()}` });
  assert.deepEqual(bothWays(dir), ['b.js:4'], 'the key that was there before stays out');
});

test('a file name git writes in quotes is still checked by --changed and --staged', { skip: !hasGit || windows }, () => {
  const names = ['we"ird.js', 'back\\slash.js', 'tab\there.js', 'line\nbreak.js', 'with space.js', 'caf\u00e9 "x".js', 'bell\x07.js'];
  const dir = pullRequest({ 'r.txt': 'r\n' }, Object.fromEntries(names.map((n) => [n, KEY])));
  assert.deepEqual(bothWays(dir), names.map((n) => `${n}:1`).sort());
});

test('files made to be slow are read in a moment', () => {
  const n = 100_000, fill = (s) => s.repeat(Math.ceil(n / s.length));
  lint([{ path: 'warm.html', text: '<p>x</p>' }, { path: 'warm.css', text: 'a{b:c}' }, { path: 'warm.md', text: 'x' }]);
  // before, each took from seconds to minutes at this size
  const slow = { 'chars.css': fill('!'), 'comments.css': fill('/*'), 'media.css': fill('@media (hover:hover){'), 'comments.html': fill('<!-- '), 'closed.html': fill('<!-- ') + '>', 'script.html': fill('<script '),
    'links.html': fill('<a '), 'spaces.md': ' '.repeat(n), 'ticks.md': fill('`') };
  for (const [path, text] of Object.entries(slow)) {
    const start = performance.now();
    lint([{ path, text }], { rules: fileRules });
    const ms = performance.now() - start;
    assert.ok(ms < 2000, `${path} took ${Math.round(ms)} ms`); // around 100 ms; a CI runner under load gets room
  }
});

test('the page checks read comments, @media blocks and unfinished tags as before', () => {
  const ids = (path, text) => lint([{ path, text }]).map((f) => `${f.id}:${f.line}`);
  const hover = 'a:hover { color: red; }\n', sticky = (css) => ids('a.css', css).filter((x) => x.startsWith('sticky-hover'));
  assert.deepEqual(sticky(hover), ['sticky-hover:1']);
  assert.deepEqual(sticky(`@media (hover: hover) {\n${hover}}\n`), []);
  assert.deepEqual(sticky(`@media (any-hover: hover) { @supports (gap: 1px) {\n${hover}} }\n`), []);
  assert.deepEqual(sticky(`@media (hover: hover) { b { color: blue; } }\n/* { */\n@media print {\n${hover}}\n`), ['sticky-hover:4'], 'after that block has closed');
  // a comment that never closes hides nothing after it, and one that does hides what is in it
  assert.ok(ids('a.html', '<p>x</p>\n<!-- open\n<img src="a.png">\n').includes('img-no-alt:3'));
  assert.ok(!ids('a.html', '<p>x</p>\n<!-- shut\n<img src="a.png"> -->\n').includes('img-no-alt:3'));
  assert.ok(ids('a.html', '<style <script>let a;</script>\n<img src="a.png">\n').includes('img-no-alt:2'));
});

test('a rule that never finishes is stopped, with the file it was reading', () => {
  const rule = { id: 'never-ends', severity: 'P1', category: 'local', since: 'local', what: 'x', fix: 'x', files: /\.js$/, check: (f) => { if (f.text === 'slow') /^(a+)+$/.test('a'.repeat(60) + 'b'); return [{ at: 0, snippet: 'x' }]; } };
  assert.equal(lintFiles([{ path: 'a.js', text: 'x' }], { rules: [rule], limit: 200 }).length, 1);
  assert.throws(() => lintFiles([{ path: 'a.js', text: 'x' }, { path: 'b.js', text: 'slow' }], { rules: [rule], limit: 200 }), { code: 'TELLSWEEP_TOO_SLOW', file: 'b.js', message: 'never-ends did not finish b.js in 0.2 seconds' });
  assert.throws(() => within(100, 'it', null, () => { for (;;); }), { code: 'TELLSWEEP_TOO_SLOW' });
  assert.throws(() => within(100, 'it', null, () => { throw new TypeError('its own'); }), TypeError);
});

test('many files that are each within the limit are all read, however long they take together', () => {
  const wait = (ms) => { const end = performance.now() + ms; while (performance.now() < end); };
  assert.deepEqual(eachWithin(400, 'it', [1, 2, 3, 4, 5, 6, 7, 8], (n) => { wait(90); return n; }), [1, 2, 3, 4, 5, 6, 7, 8]);
});

test('the command line exits 2 on a file that holds a rule up', () => {
  const dir = folder({ 'a.js': 'let a;\n', 'rules/slow.mjs': "export default { id: 'never-ends', severity: 'P1', what: 'x', fix: 'x', files: /a\\.js$/, check() { for (;;); } };\n" });
  const r = runIn(dir, ['.', '--no-config', '--rules', 'rules']);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /never-ends did not finish a\.js in 10 seconds, so the check stopped/);
});

test('named pipes are skipped, not waited on', { skip: windows }, () => {
  const dir = folder({ 'a.md': '# A\n\nI hope this helps!\n' });
  for (const name of ['hang.js', 'page.html', '.tellsweepignore', 'robots.txt']) assert.equal(spawnSync('mkfifo', [join(dir, name)]).status, 0);
  const r = runIn(dir, ['.', '--no-config', '--json'], { timeout: 20_000 });
  assert.equal(r.signal, null, 'it hung');
  assert.deepEqual(JSON.parse(r.stdout)[0].findings.map((f) => f.file), ['a.md']);
  spawnSync('mkfifo', [join(dir, '.tellsweeprc.json')]);
  const c = runIn(dir, ['.'], { timeout: 20_000 });
  assert.equal(c.status, 2); assert.match(c.stderr, /\.tellsweeprc\.json isn't a file/);
});

test('--stdin stops reading at the size cap, and reads a slow pipe to its end', { skip: windows }, () => {
  const dir = folder({});
  const endless = spawnSync('bash', ['-c', `yes | "${process.execPath}" "${cli}" --stdin --stdin-filename a.js`], { cwd: dir, env, encoding: 'utf8', timeout: 20_000 });
  assert.equal(endless.status, 2); assert.match(endless.stderr, /standard input is over the 1\.0 MB cap/);
  const slow = spawnSync('bash', ['-c', `(printf '# A\\n\\n'; sleep 0.3; printf 'I hope this helps!\\n') | "${process.execPath}" "${cli}" --stdin --stdin-filename a.md --quiet`], { cwd: dir, env, encoding: 'utf8', timeout: 20_000 });
  assert.match(slow.stdout, /chat-signoff +a\.md:3/);
});

test('SARIF paths are URIs', () => {
  const uri = (file, prefix = '.') => sarif([{ prefix, findings: [{ id: 'chat-signoff', severity: 'P1', file, line: 1, snippet: 'x' }] }], RULE_INFO, '0').runs[0].results[0].locations[0].physicalLocation.artifactLocation.uri;
  assert.equal(uri('src/app.js'), 'src/app.js');
  assert.equal(uri('my docs/50% #1?.md'), 'my%20docs/50%25%20%231%3F.md');
  assert.equal(uri('app/[id]/@modal/caf\u00e9.tsx'), 'app/%5Bid%5D/@modal/caf%C3%A9.tsx');
  assert.equal(uri('a:b/c:d.md'), 'a%3Ab/c:d.md');
  assert.equal(uri('a.md', 'C:/my site'), 'C:/my%20site/a.md');
});

test('the Action takes values and a path that start with a hyphen', { skip: windows }, () => {
  const script = readFileSync(join(root, 'action.yml'), 'utf8').split(/\n {6}run: \|\n/)[1].replace(/^ {8}/gm, '');
  const dir = folder({ '-docs/a.md': 'I hope this helps!\n', '-settings.json': '{ "rules": { "chat-signoff": "P0" } }' });
  const r = spawnSync('bash', ['-c', script], { cwd: dir, encoding: 'utf8', env: { ...env, GITHUB_ACTION_PATH: root, TELLSWEEP_PATH: '-docs', TELLSWEEP_CONFIG: '-settings.json' } });
  assert.equal(r.status, 1, r.stderr); assert.match(r.stdout, /^::error file=-docs\/a\.md,line=1/m);
});
