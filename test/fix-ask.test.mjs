// --fix asks before it writes: the preview, the answers, and what happens with nobody there to give one.
// tellsweep-ok-file chat-preamble chat-signoff ai-tool-file: the tests feed these examples to the CLI
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { PassThrough } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { askYesNo, someoneThere } from '../src/ask.mjs';

const cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'tellsweep.mjs');
const home = mkdtempSync(join(tmpdir(), 'tellsweep-ask-home-')), made = [home];
process.on('exit', () => made.forEach((d) => rmSync(d, { recursive: true, force: true })));
const gitconfig = join(home, 'gitconfig');
writeFileSync(gitconfig, '');
const env = { ...process.env, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: gitconfig };
delete env.CI; // CI counts as nobody there
const run = (...args) => spawnSync(process.execPath, [cli, ...args, '--no-config'], { encoding: 'utf8', env });
const git = (dir, ...args) => spawnSync('git', ['-C', dir, '-c', 'user.email=t@example.com', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8', env });
const hasGit = spawnSync('git', ['--version']).status === 0;

const README = 'Certainly! Here is the README you asked for.\n\n# Tool\n\nIt ships fast.\n', CLEAN = '# Tool\n\nIt ships fast.\n';
function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-ask-'));
  made.push(dir);
  writeFileSync(join(dir, 'README.md'), README);
  writeFileSync(join(dir, 'app.js.bak'), 'old();\n');
  git(dir, 'init', '-q', '-b', 'main'); git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', 'start');
  return dir;
}
const state = (dir) => ({ readme: readFileSync(join(dir, 'README.md'), 'utf8'), ignore: existsSync(join(dir, '.gitignore')), tracked: git(dir, 'ls-files').stdout.trim().split('\n') });
const untouched = { readme: README, ignore: false, tracked: ['README.md', 'app.js.bak'] };
const fixedState = { readme: CLEAN, ignore: true, tracked: ['README.md'] };

test('--fix with nobody to ask shows the change, makes none of it and exits 2', { skip: !hasGit }, () => {
  const dir = repo(), r = run(dir, '--fix');
  assert.equal(r.status, 2);
  assert.match(r.stdout, /--fix \(nothing changed\)\n {2}would clean README\.md/);
  assert.match(r.stdout, /^-Certainly! Here is the README you asked for\.$/m, 'the diff, without --diff');
  assert.match(r.stdout, /^\+\/app\.js\.bak$/m, 'the .gitignore line too');
  assert.match(r.stderr, /--fix changed nothing.*Add --yes to make the 2 changes/);
  assert.deepEqual(state(dir), untouched);
  const json = run(dir, '--fix', '--json');
  assert.equal(json.status, 2);
  assert.match(JSON.parse(json.stdout)[0].fixed[0], /^would clean/, 'JSON stays JSON, and says would');
  assert.deepEqual(state(dir), untouched);
});

test('--fix --yes makes the changes without asking; with nothing to change --fix needs no answer', { skip: !hasGit }, () => {
  const dir = repo(), r = run(dir, '--fix', '--yes');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /cleaned README\.md/);
  assert.deepEqual(state(dir), fixedState);
  const again = run(dir, '--fix');
  assert.equal(again.status, 0, again.stderr);
  assert.equal(again.stderr, '');
});

test('--yes goes with --fix, and not with --dry-run', () => {
  assert.equal(run('.', '--yes').status, 2);
  assert.equal(run('.', '--fix', '--yes', '--dry-run').status, 2);
});

test('only y and yes are a yes; Enter, a closed input and anything else are a no', async () => {
  const ask = (text) => {
    const input = new PassThrough(), output = new PassThrough();
    output.resume(); input.end(text);
    return askYesNo('Make this change? [y/N] ', { input, output });
  };
  for (const yes of ['y\n', 'Y\n', 'yes\n', ' YES \r\n']) assert.equal(await ask(yes), true, JSON.stringify(yes));
  for (const no of ['\n', 'n\n', 'no\n', 'yep\n', 'yesterday\n', '']) assert.equal(await ask(no), false, JSON.stringify(no));
});

test('nobody is there without a terminal on both ends, or in CI', () => {
  const tty = { isTTY: true }, pipe = {};
  assert.equal(someoneThere({ stdin: tty, stderr: tty, env: {} }), true);
  assert.equal(someoneThere({ stdin: tty, stderr: tty, env: { CI: 'false' } }), true);
  assert.equal(someoneThere({ stdin: tty, stderr: tty, env: { CI: 'true' } }), false);
  assert.equal(someoneThere({ stdin: pipe, stderr: tty, env: {} }), false);
  assert.equal(someoneThere({ stdin: tty, stderr: pipe, env: {} }), false);
});

/* the real question on a real terminal: script(1) from util-linux gives the command one. act(child) runs once the
   question shows, and types the answer. */
const hasTerminal = process.platform === 'linux' && /util-linux/.test(spawnSync('script', ['--version'], { encoding: 'utf8' }).stdout || '');
const onTerminal = (args, act) => new Promise((done, fail) => {
  const quoted = [process.execPath, cli, ...args, '--no-config'].map((a) => `'${a}'`).join(' ');
  const p = spawn('script', ['-qec', quoted, '/dev/null'], { env });
  const timer = setTimeout(() => { p.kill('SIGKILL'); fail(new Error('no question came up:\n' + out)); }, 20_000);
  let out = '', acted = false;
  p.stdout.on('data', (d) => { out += d; if (!acted && out.includes('[y/N]')) { acted = true; act(p.stdin); } });
  p.on('close', (status) => { clearTimeout(timer); done({ status, out: out.replace(/\r\n/g, '\n') }); });
});

test('on a terminal --fix shows everything it would do and writes only after a yes', { skip: !hasGit || !hasTerminal }, async () => {
  const dir = repo();
  const no = await onTerminal([dir, '--fix'], (tty) => {
    assert.deepEqual(state(dir), untouched, 'nothing is written while the question waits');
    tty.write('n\n');
  });
  assert.match(no.out, /these 2 changes:\n {2}would clean README\.md[\s\S]*would untrack app\.js\.bak[\s\S]*^-Certainly![\s\S]*^\+\/app\.js\.bak$[\s\S]*Make these 2 changes\? \[y\/N\]/m);
  assert.match(no.out, /nothing changed/);
  assert.equal(no.status, 1, 'a no is an answer: the exit code is the one the findings give');
  assert.deepEqual(state(dir), untouched);

  const yes = await onTerminal([dir, '--fix'], (tty) => tty.write('y\n'));
  assert.match(yes.out, /cleaned README\.md/);
  assert.equal(yes.out.match(/^-Certainly!/gm).length, 1, 'the diff shows once');
  assert.equal(yes.status, 0);
  assert.deepEqual(state(dir), fixedState);
});

test('--fix leaves a file alone when it was edited while the question waited', { skip: !hasGit || !hasTerminal }, async () => {
  const dir = repo(), edited = README + '\nA line typed in the meantime.\n';
  const r = await onTerminal([dir, '--fix'], (tty) => { writeFileSync(join(dir, 'README.md'), edited); tty.write('y\n'); });
  assert.match(r.out, /left README\.md alone: it changed after tellsweep read it/);
  assert.equal(readFileSync(join(dir, 'README.md'), 'utf8'), edited);
});

test('--fix goes on when a file was deleted while the question waited', { skip: !hasGit || !hasTerminal }, async () => {
  const dir = repo();
  const r = await onTerminal([dir, '--fix'], (tty) => { rmSync(join(dir, 'README.md')); tty.write('y\n'); });
  assert.match(r.out, /left README\.md alone: it changed after tellsweep read it/);
  assert.ok(!existsSync(join(dir, 'README.md')), 'and does not bring it back');
  assert.deepEqual(git(dir, 'ls-files').stdout.trim(), 'README.md', 'the backup is still untracked');
});
