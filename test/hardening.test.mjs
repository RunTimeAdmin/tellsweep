// Hardening: what a repository can't make tellsweep do. It doesn't read or write through a symbolic link, doesn't
// print a key it quotes, doesn't spend minutes on a padded page, and --preset security fails on what it finds.
// tellsweep-ok-file secret-in-log jwt-no-expiry sql-string-built: the tests feed these examples to the CLI
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lintFiles, fileRules } from '../src/engine.mjs';
import { readSkill } from '../bench/skills-benchmark.mjs';
import { notesFor } from '../scripts/release-notes.mjs';

const cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'tellsweep.mjs');
const home = mkdtempSync(join(tmpdir(), 'tellsweep-home-')), gitconfig = join(home, 'gitconfig');
writeFileSync(gitconfig, '');
const env = { ...process.env, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: gitconfig };
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', env, maxBuffer: 1 << 28 });
const git = (dir, ...args) => spawnSync('git', ['-C', dir, '-c', 'user.email=t@example.com', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8', env });
const hasGit = spawnSync('git', ['--version']).status === 0;
const noLinks = process.platform === 'win32'; // symlinks there need Developer Mode
process.on('exit', () => rmSync(home, { recursive: true, force: true }));
// a Stripe-shaped key, put together at run time so the file itself holds none
const KEY = ['sk', 'live', 'Q7wR2tY9uI3oP5aS8dF1gH4j'].join('_');

function folder(files) {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-hard-'));
  for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); }
  return dir;
}

test('--fix does not append to a .gitignore that links outside the repository', { skip: noLinks || !hasGit }, () => {
  const outside = mkdtempSync(join(tmpdir(), 'tellsweep-outside-')), target = join(outside, 'victim.txt');
  writeFileSync(target, 'OUTSIDE-ORIGINAL\n');
  const dir = folder({ '.env.local': 'X=1\n' });
  try {
    symlinkSync(target, join(dir, '.gitignore'));
    git(dir, 'init', '-q', '-b', 'main'); git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'start');
    const r = run(dir, '--fix', '--no-config');
    assert.equal(readFileSync(target, 'utf8'), 'OUTSIDE-ORIGINAL\n');
    assert.match(r.stdout, /left \.gitignore alone: it is a link/);
    assert.match(r.stdout, /untracked \.env\.local/); // the untracking itself still happens
  } finally { rmSync(dir, { recursive: true, force: true }); rmSync(outside, { recursive: true, force: true }); }
});

test('a linked .tellsweepignore or robots.txt is not read', { skip: noLinks }, () => {
  const outside = mkdtempSync(join(tmpdir(), 'tellsweep-outside-'));
  writeFileSync(join(outside, 'ignore'), 'notes.md\n');
  writeFileSync(join(outside, 'robots'), 'User-agent: *\nDisallow: /\n');
  const dir = folder({ 'notes.md': 'Hope this helps!\n' });
  try {
    symlinkSync(join(outside, 'ignore'), join(dir, '.tellsweepignore'));
    symlinkSync(join(outside, 'robots'), join(dir, 'robots.txt'));
    const ids = JSON.parse(run(dir, '--json', '--no-config', '--fail-on', 'none').stdout)[0].findings.map((f) => f.id);
    assert.ok(ids.includes('chat-signoff'), 'the linked ignore file was obeyed');
    assert.ok(!ids.includes('noindex-left-on'), 'the linked robots.txt was read');
  } finally { rmSync(dir, { recursive: true, force: true }); rmSync(outside, { recursive: true, force: true }); }
});

test('init does not write through a link, even one that points nowhere yet', { skip: noLinks }, () => {
  const outside = mkdtempSync(join(tmpdir(), 'tellsweep-outside-')), dir = folder({});
  try {
    symlinkSync(join(outside, 'planted.json'), join(dir, '.tellsweeprc.json'));
    run('init', dir);
    assert.ok(!existsSync(join(outside, 'planted.json')), 'init wrote outside the folder');
  } finally { rmSync(dir, { recursive: true, force: true }); rmSync(outside, { recursive: true, force: true }); }
});

test('snippets never print a key in full, whichever rule quotes the line', () => {
  const text = [
    `console.log("using", apiKey, "${KEY}");`,
    `logger.info("token=" + accessToken + "${KEY}");`,
    `const t = jwt.sign(payload, "${KEY}");`,
    'console.log("no key set:", password);',
  ].join('\n');
  const found = lintFiles([{ path: 'src/a.js', text }], { rules: fileRules });
  const quoted = found.filter((f) => ['secret-in-log', 'jwt-no-expiry'].includes(f.id));
  assert.equal(quoted.length, 4, JSON.stringify(found));
  for (const f of found) assert.ok(!f.snippet.includes(KEY.slice(8, 20)), `${f.id} printed the key: ${f.snippet}`);
  // what the call is stays readable: short strings and environment variable names are kept
  assert.ok(quoted.some((f) => f.snippet === 'console.log("no key set:", password)'), JSON.stringify(quoted));
  const named = lintFiles([{ path: 'src/b.js', text: 'logger.info("STRIPE_SECRET_KEY", secretKey);\n' }], { rules: fileRules }).find((f) => f.id === 'secret-in-log');
  assert.equal(named?.snippet, 'logger.info("STRIPE_SECRET_KEY", secretKey)');
});

test('an HTML file over the size cap is skipped and named, and --max-file-size raises the cap', () => {
  const block = '<div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%)"><p>Elevate your workflow.</p></div>\n';
  const dir = folder({ 'big.html': '<!doctype html><title>x</title>' + block.repeat(Math.ceil((2.2 * (1 << 20)) / block.length)), 'small.html': '<!doctype html><title>x</title>' + block });
  try {
    const r = run(dir, '--json', '--no-config', '--fail-on', 'none');
    assert.match(r.stderr, /skipped 1 HTML or CSS file over 2\.0 MB, not checked: big\.html \(2\.2 MB\)/);
    const files = new Set(JSON.parse(r.stdout)[0].findings.map((f) => f.file));
    assert.ok(!files.has('big.html') && files.has('small.html'), [...files].join(', '));
    const raised = run(dir, '--json', '--no-config', '--fail-on', 'none', '--max-file-size', '3');
    assert.equal(raised.stderr, '');
    assert.ok(JSON.parse(raised.stdout)[0].findings.some((f) => f.file === 'big.html'));
    assert.equal(run(dir, '--max-file-size', '0').status, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--preset security and audit fail on a P1 finding unless --fail-on says otherwise', () => {
  const dir = folder({ 'app.mjs': 'db.query(`SELECT * FROM users WHERE id = ${req.query.id}`);\n' });
  try {
    assert.equal(run(dir, '--preset', 'security', '--no-config', '--quiet').status, 1);
    assert.equal(run('audit', dir, '--no-config', '--quiet').status, 1);
    assert.equal(run(dir, '--preset', 'security', '--no-config', '--fail-on', 'P0').status, 0);
    assert.equal(run(dir, '--no-config').status, 0); // the default run is unchanged: no security rules, P0 gate
    writeFileSync(join(dir, '.tellsweeprc.json'), '{ "preset": "security", "failOn": "P0" }');
    assert.equal(spawnSync(process.execPath, [cli, '.'], { cwd: dir, encoding: 'utf8', env }).status, 0, 'a failOn the team wrote down wins');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the skills benchmark does not read through a link in a skill', { skip: noLinks }, () => {
  const outside = mkdtempSync(join(tmpdir(), 'tellsweep-outside-')), dir = folder({ 'SKILL.md': '# a skill\n' });
  try {
    writeFileSync(join(outside, 'id_rsa'), 'not for the benchmark\n');
    symlinkSync(join(outside, 'id_rsa'), join(dir, 'notes'));
    symlinkSync(outside, join(dir, 'more'));
    assert.deepEqual(readSkill(dir, 's').map((f) => f.path), ['.claude/skills/s/SKILL.md']);
  } finally { rmSync(dir, { recursive: true, force: true }); rmSync(outside, { recursive: true, force: true }); }
});

test('release notes come from the version\'s CHANGELOG section', () => {
  const log = '# Changelog\n\n## Unreleased\n\n## [1.1.0](x) - 2026-02-02\n\n- New.\n\n## [1.0.0](x) - 2026-01-01\n\n- Old.\n';
  assert.equal(notesFor(log, '1.1.0'), '- New.\n');
  assert.equal(notesFor(log, '1.0.0'), '- Old.\n');
  assert.equal(notesFor(log, '2.0.0'), null);
});
