// The command line: --fix, --dry-run, --fail-on, --format and --changed, run against throwaway git repositories.
// tellsweep-ok-file chat-preamble chatgpt-citation chat-signoff prompt-echo-comment box-drawing-divider emoji-log ai-tool-file waiver-no-reason: the tests feed these examples to the CLI
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { fixFiles, lint } from '../src/engine.mjs';

const cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'tellsweep.mjs');
// git with no global or system config and an empty home, so the user's own ignores and hooks stay out of it
const home = mkdtempSync(join(tmpdir(), 'tellsweep-home-')), gitconfig = join(home, 'gitconfig');
writeFileSync(gitconfig, ''); // an empty file: Git for Windows can't read the null device as a config file
const env = { ...process.env, HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: home, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: gitconfig };
const run = (...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', env });
const git = (dir, ...args) => spawnSync('git', ['-C', dir, '-c', 'user.email=t@example.com', '-c', 'user.name=t', '-c', 'commit.gpgsign=false', ...args], { encoding: 'utf8', env });
const hasGit = spawnSync('git', ['--version']).status === 0;
process.on('exit', () => rmSync(home, { recursive: true, force: true }));

function repo(files) {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-cli-'));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '-m', 'start');
  return dir;
}

test('--fix removes debris, keeps copy, and untracks tool, backup and .env files without deleting them', { skip: !hasGit }, () => {
  const dir = repo({
    'README.md': 'Certainly! Here is the README you asked for.\n\n# Tool\n\nIt ships fast.\n\nI hope this helps!\n',
    'app.js': '// ── Routes ──────────\napp.get("/", h);\n// added per your request\nconst retries = 3;\n',
    '.claude/settings.local.json': '{}',
    'app.js.bak': 'app.get("/", old);\n',
    '.env': 'STRIPE_SECRET_KEY=sk_' + 'q'.repeat(10) + '7Hd9Kx2mPz\n',
    '.opencode/plans/one.md': '# plan\n',
    '.opencode/plans/two.md': '# plan\n',
  });
  try {
    const dry = run(dir, '--fix', '--dry-run');
    assert.match(dry.stdout, /would clean README\.md/);
    assert.match(dry.stdout, /would untrack \.env .*rotate/);
    assert.match(readFileSync(join(dir, 'README.md'), 'utf8'), /Certainly/); // nothing written

    const r = run(dir, '--fix', '--yes');
    assert.equal(readFileSync(join(dir, 'README.md'), 'utf8'), '# Tool\n\nIt ships fast.\n\n');
    assert.equal(readFileSync(join(dir, 'app.js'), 'utf8'), '// Routes\napp.get("/", h);\nconst retries = 3;\n');
    assert.ok(existsSync(join(dir, '.env')) && existsSync(join(dir, '.claude/settings.local.json')), 'files stay on disk');
    const tracked = git(dir, 'ls-files').stdout;
    assert.ok(!tracked.includes('.env') && !tracked.includes('settings.local.json') && !tracked.includes('app.js.bak'), tracked);
    assert.ok(existsSync(join(dir, 'app.js.bak')), 'the backup stays on disk');
    assert.match(readFileSync(join(dir, '.gitignore'), 'utf8'), /^\/\.env$/m);
    assert.ok(!tracked.includes('.opencode/plans'), 'the plans folder is untracked as a whole');
    assert.match(readFileSync(join(dir, '.gitignore'), 'utf8'), /^\/\.opencode\/plans\/$/m);
    assert.ok(existsSync(join(dir, '.opencode/plans/two.md')));
    assert.match(r.stdout, /clean/); // nothing left to report
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--fix deletes an opener that announces an answer, and leaves a sentence a person could have written', () => {
  const fixed = (path, text) => fixFiles([{ path, text }])[0]?.text ?? text;
  for (const line of ['Certainly! Here is the README:', 'Sure! Here\u2019s a summary:', 'Of course! Below is the new version.', 'Here is the updated README:'])
    assert.equal(fixed('README.md', line + '\n\n# Tool\n'), '# Tool\n', line);
  for (const text of ['# FAQ\n\nSure, I will walk you through it.\n', '> Of course, I have the logs.\n', 'Got it. I will add the tests tomorrow.\n']) {
    assert.ok(lint([{ path: 'notes.md', text }]).some((f) => f.id === 'chat-preamble'), 'still reported');
    assert.equal(fixed('notes.md', text), text);
  }
  const code = '# Sure, I have a lock here\nx = 1\n';
  assert.equal(fixed('a.py', code), code);
});

test('--fix cuts citation markers from documents and pages, never from code or data', () => {
  const fixed = (path, text) => fixFiles([{ path, text }])[0]?.text ?? text;
  const q = '?utm_source=' + 'chatgpt.com';
  assert.equal(fixed('notes.md', `See [a](https://a.example/${q}).\n`), 'See [a](https://a.example/).\n');
  assert.equal(fixed('a.html', `<a href="https://a.example/${q}">a</a>\n`), '<a href="https://a.example/">a</a>\n');
  const script = `<script>if (location.search.includes('${q}')) track('ai');</script>\n`;
  for (const [path, text] of [['app.js', `if (url.includes('${q}')) source = 'ai';\n`], ['redirects.json', `{"to":"https://a.example/${q}"}\n`], ['conf.yml', `to: https://a.example/${q}\n`], ['parse.py', "ID = 'turn0" + "search1'\n"], ['b.html', script]]) {
    assert.ok(lint([{ path, text }]).some((f) => f.id === 'chatgpt-citation'), path + ' is still reported');
    assert.equal(fixed(path, text), text);
  }
  assert.equal(fixed('c.html', script + `<a href="https://a.example/${q}">a</a>\n`), script + '<a href="https://a.example/">a</a>\n');
});

test('--fix cuts citation markers from the text of a page or an MDX file, never from the code in it', () => {
  const fixed = (path, text) => fixFiles([{ path, text }])[0]?.text ?? text;
  const q = '?utm_source=' + 'chatgpt.com', link = `https://a.example/${q}`, turn = 'turn0' + 'search1', cite = ':contentReference' + '[oaicite:0]{index=0}';
  for (const [path, text] of [
    ['a.mdx', `export const ai = (u) => u.includes('${q}');\n\n# Hi\n`],
    ['b.mdx', `export const links = [\n  '${link}',\n\n  '${turn}',\n];\n\n# Hi\n`],
    ['c.mdx', `# Hi\n\n<Track on={(u) => u === '${link}'} id="${turn}" />\n`],
    ['robots.txt', `Disallow: /*${q}\nDisallow: https://*${q}\n`],
    ['blocklist.txt', `${q}\n`],
    ['a.html', `<a onclick="if (n > 1 && url === '${link}') go()" data-id='${turn}' href="javascript:go('${turn}')">x</a>\n`],
  ]) {
    assert.ok(lint([{ path, text }]).some((f) => f.id === 'chatgpt-citation'), path + ' is still reported');
    assert.equal(fixed(path, text), text, path);
  }
  // near misses: the same markers in text, a link or an alt text are debris
  assert.equal(fixed('d.mdx', `import A from './a'\n\nIt grew ${cite} [a](${link}).\n\nimport stays code: {x}\n`), "import A from './a'\n\nIt grew [a](https://a.example/).\n\nimport stays code: {x}\n");
  assert.equal(fixed('c.html', `<p>Up ${turn}.</p><img alt="A map ${turn}" src="m.png"><a href="${link}&x=1">a</a>\n`), '<p>Up.</p><img alt="A map" src="m.png"><a href="https://a.example/?x=1">a</a>\n');
});

test('--fix leaves a file that is not UTF-8 alone, and keeps the bytes of a .gitignore that is not', { skip: !hasGit }, () => {
  const latin = Buffer.from('Certainly! Here is the README:\n\n# Tool\n\ncaf\xe9\n', 'latin1'), ignore = Buffer.from('caf\xe9/\n', 'latin1');
  const dir = repo({ 'README.md': latin, 'x.js.bak': 'old\n', '.gitignore': ignore });
  try {
    const dry = run(dir, '--fix', '--dry-run');
    assert.match(dry.stdout, /left README\.md alone: it isn't UTF-8/, 'the preview says so too');
    assert.match(run(dir, '--fix', '--yes').stdout, /left README\.md alone: it isn't UTF-8/);
    assert.deepEqual(readFileSync(join(dir, 'README.md')), latin);
    const now = readFileSync(join(dir, '.gitignore'));
    assert.deepEqual(now.subarray(0, ignore.length), ignore);
    assert.match(now.toString('latin1'), /^\/x\.js\.bak$/m);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--fix says when git refuses to untrack a file, and when git never had it', { skip: !hasGit }, () => {
  const dir = repo({ 'app.js': '1;\n', 'x.js.bak': 'one\n' });
  try {
    writeFileSync(join(dir, 'x.js.bak'), 'two\n'); git(dir, 'add', '-f', 'x.js.bak');
    writeFileSync(join(dir, 'x.js.bak'), 'three\n');
    assert.match(run(dir, '--fix', '--dry-run').stdout, /can't untrack x\.js\.bak: its staged copy differs/);
    const r = run(dir, '--fix', '--yes');
    assert.match(r.stdout, /couldn't untrack x\.js\.bak: its staged copy differs/);
    assert.doesNotMatch(r.stdout, /^ *untracked/m);
    assert.ok(!existsSync(join(dir, '.gitignore')), 'no line for a file git still tracks');
    assert.equal(git(dir, 'show', ':x.js.bak').stdout, 'two\n', 'the staged copy is still there');

    git(dir, 'reset', '-q', '--hard');
    writeFileSync(join(dir, 'new.js.bak'), 'new\n');
    assert.match(run(dir, '--fix', '--yes').stdout, /added new\.js\.bak to \.gitignore \(git doesn't track it\)/);
    assert.match(readFileSync(join(dir, '.gitignore'), 'utf8'), /^\/new\.js\.bak$/m);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--fix untracks only the file it names, when git would read the name as a pattern', { skip: !hasGit || process.platform === 'win32' }, () => {
  const dir = repo({ 'keep.py': '1\n', 'main.js': '2;\n', ':!x.bak': 'old\n' });
  try {
    run(dir, '--fix', '--yes');
    assert.deepEqual(git(dir, 'ls-files').stdout.trim().split('\n').sort(), ['keep.py', 'main.js']);
    assert.ok(existsSync(join(dir, ':!x.bak')), 'the backup stays on disk');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--fix writes a .gitignore line that matches a file in a [bracketed] folder', { skip: !hasGit }, () => {
  const dir = repo({ 'app/[id]/page.tsx': 'export default 1;\n', 'app/[id]/page.tsx.bak': 'export default 0;\n' });
  try {
    run(dir, '--fix', '--yes');
    assert.match(readFileSync(join(dir, '.gitignore'), 'utf8'), /^\/app\/\\\[id\\\]\/page\.tsx\.bak$/m);
    git(dir, 'add', '-A'); // the backup used to come straight back here
    assert.deepEqual(git(dir, 'ls-files').stdout.trim().split('\n').sort(), ['.gitignore', 'app/[id]/page.tsx']);
    const once = readFileSync(join(dir, '.gitignore'), 'utf8');
    git(dir, 'add', '-f', 'app/[id]/page.tsx.bak');
    run(dir, '--fix', '--yes');
    assert.equal(readFileSync(join(dir, '.gitignore'), 'utf8'), once, 'the line is not added twice');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--fix leaves emoji logs, emoji headings and comments that share a line with code alone', () => {
  const [out] = fixFiles([
    { path: 'app.js', text: 'console.log("🚀 up");\nx(); // fixed the bug you mentioned\nconst b = 2; // ── inline ──────\n' },
    { path: 'README.md', text: '## 🚀 Start\n' },
  ]);
  assert.equal(out, undefined);
});

test('--fail-on sets the exit code; bad options exit 2', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-cli-'));
  try {
    writeFileSync(join(dir, 'notes.md'), 'I hope this helps!\n'); // P1
    assert.equal(run(dir).status, 0);
    assert.equal(run(dir, '--fail-on', 'P1').status, 1);
    assert.equal(run(dir, '--fail-on=P2').status, 1);
    assert.equal(run(dir, '--fail-on', 'none').status, 0);
    assert.equal(run(dir, '--fail-on', 'P9').status, 2);
    assert.equal(run(dir, '--wat').status, 2);
    assert.equal(run(dir, '--fix', '--changed', 'main').status, 2);
    assert.equal(run(join(dir, 'no-such-folder')).status, 2);
    assert.equal(run(dir, '-x').status, 2);
    // with nothing after it, tellsweep checks the folder it runs in
    const bare = spawnSync(process.execPath, [cli, '--fail-on', 'P1'], { encoding: 'utf8', env, cwd: dir });
    assert.equal(bare.status, 1);
    assert.match(bare.stdout, /notes\.md:1/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('usage mistakes say what went wrong in one line, on stderr; --version prints the version', () => {
  const r = run('.', '--wat');
  assert.equal(r.stdout, '');
  assert.match(r.stderr, /^tellsweep: unknown option --wat\nRun tellsweep --help/);
  const missing = run('no-such-folder');
  assert.match(missing.stderr, /no file or folder called no-such-folder/);
  assert.doesNotMatch(missing.stderr, /at |ENOENT/, 'no stack trace');
  const version = JSON.parse(readFileSync(join(dirname(cli), 'package.json'), 'utf8')).version;
  assert.equal(run('--version').stdout.trim(), version);
  assert.equal(run('-v').stdout.trim(), version);
});

test('files saved on Windows: CRLF line ends and a byte-order mark are read the same, and --fix keeps them', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-cli-'));
  const crlf = (s) => s.replace(/\n/g, '\r\n');
  try {
    writeFileSync(join(dir, 'README.md'), crlf('Certainly! Here is the README you asked for.\n\n# Tool\n\nIt ships fast.\n'));
    writeFileSync(join(dir, 'NOTES.md'), '\uFEFF' + crlf('Here is the updated plan:\n\n- ship it\n'));
    writeFileSync(join(dir, 'app.js'), crlf('// ── Routes ──────────\napp.get("/", h);\n'));
    mkdirSync(join(dir, '.claude'));
    writeFileSync(join(dir, '.claude', 'settings.json'), '\uFEFF' + crlf('{\n  "permissions": { "defaultMode": "bypassPermissions" }\n}\n'));
    const ids = JSON.parse(run(dir, '--json').stdout)[0].findings.map((f) => `${f.id} ${f.file}:${f.line}`).sort();
    assert.deepEqual(ids, ['agent-permission-bypass .claude/settings.json:2', 'box-drawing-divider app.js:1', 'chat-preamble NOTES.md:1', 'chat-preamble README.md:1']);
    run(dir, '--fix', '--yes');
    assert.equal(readFileSync(join(dir, 'README.md'), 'utf8'), crlf('# Tool\n\nIt ships fast.\n'));
    assert.equal(readFileSync(join(dir, 'NOTES.md'), 'utf8'), '\uFEFF' + crlf('- ship it\n'));
    assert.equal(readFileSync(join(dir, 'app.js'), 'utf8'), crlf('// Routes\napp.get("/", h);\n'));
    writeFileSync(join(dir, '.tellsweeprc.json'), '\uFEFF{ "failOn": "none" }'); // PowerShell 5 writes UTF-8 with a BOM
    assert.equal(spawnSync(process.execPath, [cli, '.'], { encoding: 'utf8', env, cwd: dir }).status, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--require-reason: a bare waiver keeps nothing and fails a P1 gate', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-cli-'));
  try {
    writeFileSync(join(dir, 'notes.md'), 'I hope this helps! <!-- tellsweep-ok chat-signoff -->\n');
    assert.equal(run(dir, '--fail-on', 'P1').status, 0);
    const strict = run(dir, '--fail-on', 'P1', '--require-reason', '--json');
    assert.equal(strict.status, 1);
    assert.deepEqual(JSON.parse(strict.stdout)[0].findings.map((f) => f.id).sort(), ['chat-signoff', 'waiver-no-reason']);
    writeFileSync(join(dir, 'notes.md'), 'I hope this helps! <!-- tellsweep-ok chat-signoff: quoting a bot reply -->\n');
    assert.equal(run(dir, '--fail-on', 'P1', '--require-reason').status, 0);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--format github writes annotations', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-cli-'));
  try {
    writeFileSync(join(dir, 'notes.md'), 'Intro.\n\nI hope this helps!\n');
    const out = run(dir, '--format', 'github').stdout.trim().split('\n');
    assert.equal(out.length, 1);
    assert.match(out[0], /^::warning file=.*notes\.md,line=3,title=tellsweep chat-signoff \(P1\)::/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--changed reports only lines changed since a ref, and new files', { skip: !hasGit }, () => {
  const dir = repo({ 'old.js': '// added per your request\nconst a = 1;\n' });
  try {
    git(dir, 'checkout', '-q', '-b', 'feature');
    writeFileSync(join(dir, 'old.js'), '// added per your request\nconst a = 1;\n// ── Routes ──────\n');
    writeFileSync(join(dir, 'new.js'), 'console.log("🚀 up");\n');
    const all = JSON.parse(run(dir, '--json').stdout)[0].findings.map((f) => f.id).sort();
    const changed = JSON.parse(run(dir, '--json', '--changed', 'main').stdout)[0].findings.map((f) => `${f.id} ${f.file}:${f.line}`).sort();
    assert.deepEqual(all, ['box-drawing-divider', 'emoji-log', 'prompt-echo-comment']);
    assert.deepEqual(changed, ['box-drawing-divider old.js:3', 'emoji-log new.js:1']);
    assert.equal(run(dir, '--changed', 'no-such-branch').status, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--write-baseline and --baseline: only new findings count, P0 always does', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-base-'));
  try {
    writeFileSync(join(dir, 'notes.md'), 'I hope this helps!\n');
    writeFileSync(join(dir, 'app.js'), '// Helper functions\nrun();\n');
    writeFileSync(join(dir, 'README.md'), 'As an AI language model, I can\'t browse.\n'); // P0
    const base = join(dir, 'base.json');
    const w = run(dir, '--write-baseline', base);
    assert.equal(w.status, 0);
    assert.match(w.stdout, /2 known findings\. 1 P0 finding was left out/);
    let r = run(dir, '--baseline', base, '--json');
    assert.deepEqual(JSON.parse(r.stdout)[0].findings.map((f) => f.id), ['ai-self-reference']);
    writeFileSync(join(dir, 'app.js'), '\n\n// Helper functions\nrun();\n// Constants\n'); // moved, plus one new
    r = run(dir, '--baseline', base, '--json', '--fail-on', 'P2');
    const left = JSON.parse(r.stdout)[0].findings;
    assert.deepEqual(left.map((f) => f.id).sort(), ['ai-self-reference', 'section-label-comment']);
    assert.equal(left.find((f) => f.id === 'section-label-comment').line, 5); // the new one, not the moved one
    assert.equal(r.status, 1);
    assert.equal(run(dir, '--baseline', join(dir, 'missing.json')).status, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--format sarif, --list-rules and --explain', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-sarif-'));
  try {
    writeFileSync(join(dir, 'notes.md'), 'Intro.\n\nI hope this helps!\n');
    const s = JSON.parse(run(dir, '--format', 'sarif').stdout);
    assert.equal(s.version, '2.1.0');
    const [res] = s.runs[0].results;
    assert.equal(res.ruleId, 'chat-signoff');
    assert.equal(res.level, 'warning');
    assert.equal(res.locations[0].physicalLocation.region.startLine, 3);
    assert.ok(res.locations[0].physicalLocation.artifactLocation.uri.endsWith('/notes.md'));
    assert.equal(s.runs[0].tool.driver.rules[res.ruleIndex].id, 'chat-signoff');
    assert.ok(res.partialFingerprints['tellsweep/v1']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
  const list = JSON.parse(run('--list-rules', '--format', 'json').stdout);
  assert.ok(list.some((r) => r.id === 'mcp-inline-secret' && r.severity === 'P1'));
  assert.match(run('--explain', 'ai-tool-file').stdout, /ai-tool-file \(P1, AI tool files and leftovers, since 0\.1\.0\)[\s\S]*Fix:[\s\S]*--fix untracks[\s\S]*docs\/rules\.md#ai-tool-file/);
  const mcp = JSON.parse(run('--list-rules', '--category', 'mcp', '--format', 'json').stdout);
  assert.deepEqual(mcp.map((r) => r.id).sort(), ['mcp-auto-approve', 'mcp-broad-filesystem', 'mcp-inline-secret', 'mcp-shell-wrapper', 'mcp-unfrozen-launcher', 'mcp-unpinned-server']);
  assert.deepEqual(Object.keys(mcp[0]).sort(), ['category', 'docs', 'fix', 'fixable', 'id', 'severity', 'since', 'what']);
  assert.equal(run('--list-rules', '--category', 'nope').status, 2);
  assert.equal(run('--explain', 'no-such-rule').status, 2);
});

test('never follows a symlink out of the folder', { skip: process.platform === 'win32' }, () => {
  const outside = mkdtempSync(join(tmpdir(), 'tellsweep-outside-')), dir = mkdtempSync(join(tmpdir(), 'tellsweep-link-'));
  try {
    writeFileSync(join(outside, 'reply.md'), 'I hope this helps!\n');
    symlinkSync(outside, join(dir, 'elsewhere'));
    symlinkSync(join(outside, 'reply.md'), join(dir, 'reply.md'));
    symlinkSync(dir, join(dir, 'loop')); // a link back into itself must not hang the walk
    writeFileSync(join(dir, 'notes.md'), 'Hope this helps!\n');
    const r = spawnSync(process.execPath, [cli, dir, '--json'], { encoding: 'utf8' });
    assert.deepEqual(JSON.parse(r.stdout)[0].findings.map((f) => f.file), ['notes.md']);
  } finally { rmSync(dir, { recursive: true, force: true }); rmSync(outside, { recursive: true, force: true }); }
});

test('reads a file whose name is not UTF-8 instead of stopping', { skip: process.platform !== 'linux' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-cli-'));
  try {
    // "Forge Dashboard – Wireframes.md" with the dash in a Windows code page, as an unzipped archive leaves it
    const sub = join(dir, 'specs'); mkdirSync(sub);
    const raw = Buffer.concat([Buffer.from(sub + '/Forge '), Buffer.from([0xd4, 0xc7, 0xf6]), Buffer.from(' Wireframes.md')]);
    writeFileSync(raw, 'Hope this helps!\n');
    const r = run(dir, '--json', '--fail-on', 'none');
    assert.equal(r.status, 0, r.stderr);
    const [report] = JSON.parse(r.stdout);
    assert.ok(report.findings.some((f) => f.id === 'chat-signoff' && f.file.startsWith('specs/Forge ')), r.stdout);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('runs through a symlink, the way npm links the tellsweep command', { skip: process.platform === 'win32' }, () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-cli-'));
  try {
    symlinkSync(cli, join(dir, 'tellsweep'));
    const r = spawnSync(process.execPath, [join(dir, 'tellsweep'), '--help'], { encoding: 'utf8' });
    assert.match(r.stdout, /--fail-on/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--output writes the report to a file; --max-warnings caps what --fail-on lets through', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-out-'));
  try {
    writeFileSync(join(dir, 'notes.md'), 'I hope this helps!\n\nHope this helps!\n'); // two P1
    const file = join(dir, 'report.sarif');
    const r = run(dir, '--format', 'sarif', '--output', file);
    assert.equal(r.status, 0);
    assert.match(r.stdout, /^tellsweep: 2 findings written to /);
    assert.equal(JSON.parse(readFileSync(file, 'utf8')).runs[0].results.length, 2);
    assert.equal(run(dir, '--output').status, 2);
    assert.equal(run(dir, `--output=${join(dir, 'no-such-folder', 'r.txt')}`).status, 2);

    assert.equal(run(dir, '--max-warnings', '2').status, 0);
    const over = run(dir, '--max-warnings', '1');
    assert.equal(over.status, 1);
    assert.match(over.stdout, /2 findings below the --fail-on level, more than --max-warnings 1 allows/);
    assert.equal(run(dir, '--fail-on', 'P1', '--max-warnings', '0').status, 1); // P1 fails on its own
    assert.equal(run(dir, '--fail-on', 'none', '--max-warnings=1').status, 1); // with none, every finding counts
    assert.equal(run(dir, '--max-warnings', 'lots').status, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--staged reports only what the next commit adds, as it stands in the index', { skip: !hasGit }, () => {
  const dir = repo({ 'notes.md': 'I hope this helps!\n\nIntro.\n' }); // an old finding, already committed
  try {
    const ids = (...a) => JSON.parse(run(dir, '--staged', '--json', ...a).stdout)[0].findings.map((f) => `${f.id} ${f.file}:${f.line}`);
    assert.deepEqual(ids(), []);
    writeFileSync(join(dir, 'notes.md'), 'I hope this helps!\n\nIntro.\n\nHope this helps!\n');
    assert.deepEqual(ids(), [], 'not staged yet');
    git(dir, 'add', 'notes.md');
    writeFileSync(join(dir, 'notes.md'), 'I hope this helps!\n\nIntro.\n'); // the working copy changes back; the commit would not
    assert.deepEqual(ids(), ['chat-signoff notes.md:5']);
    writeFileSync(join(dir, 'new.js'), 'console.log("🚀 up");\n');
    assert.deepEqual(ids(), ['chat-signoff notes.md:5'], 'untracked files are not in the commit');
    git(dir, 'add', 'new.js');
    assert.deepEqual(ids().sort(), ['chat-signoff notes.md:5', 'emoji-log new.js:1']);
    assert.equal(run(dir, '--staged', '--fail-on', 'P1').status, 1);
    assert.equal(run(dir, '--staged', '--changed', 'main').status, 2);
    assert.equal(run(dir, '--staged', '--fix').status, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('.tellsweeprc.json sets levels, ignores paths and fills in flags; the command line wins', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-rc-'));
  const runIn = (...a) => spawnSync(process.execPath, [cli, ...a], { encoding: 'utf8', env, cwd: dir });
  const ids = (...a) => JSON.parse(runIn('.', '--json', ...a).stdout)[0].findings.map((f) => `${f.severity} ${f.id} ${f.file}`).sort();
  try {
    mkdirSync(join(dir, 'docs')); mkdirSync(join(dir, 'fixtures'));
    writeFileSync(join(dir, 'notes.md'), 'I hope this helps!\n');                    // chat-signoff, P1
    writeFileSync(join(dir, 'docs', 'guide.md'), 'Intro.\n\nI hope this helps!\n');    // turned off under docs/
    writeFileSync(join(dir, 'fixtures', 'bad.md'), 'I hope this helps!\n');           // ignored
    writeFileSync(join(dir, 'app.js'), '// Helper functions\nrun();\n');              // section-label-comment, P2 -> P1
    writeFileSync(join(dir, '.tellsweeprc.json'), JSON.stringify({
      failOn: 'P1', format: 'json', ignore: ['fixtures/'],
      rules: { 'section-label-comment': 'P1' },
      overrides: [{ files: ['docs/**'], rules: { 'chat-signoff': 'off' } }],
    }));
    assert.deepEqual(ids(), ['P1 chat-signoff notes.md', 'P1 section-label-comment app.js']);
    assert.equal(runIn('.').status, 1, 'failOn P1 from the file');
    assert.equal(runIn('.', '--fail-on', 'none').status, 0, 'the flag wins');
    assert.doesNotThrow(() => JSON.parse(runIn('.').stdout), 'format json from the file');
    assert.equal(ids('--no-config').length, 4);

    // --fix leaves a rule that the config turns off alone
    writeFileSync(join(dir, 'docs', 'guide.md'), 'Certainly! Here is the guide.\n\nIntro.\n');
    writeFileSync(join(dir, '.tellsweeprc.json'), JSON.stringify({ overrides: [{ files: ['docs/'], rules: { 'chat-preamble': 'off' } }] }));
    writeFileSync(join(dir, 'notes.md'), 'Certainly! Here is the note.\n\nBody.\n');
    runIn('.', '--fix', '--yes');
    assert.match(readFileSync(join(dir, 'docs', 'guide.md'), 'utf8'), /^Certainly/);
    assert.equal(readFileSync(join(dir, 'notes.md'), 'utf8'), 'Body.\n');

    // mistakes stop the run instead of quietly turning a check off
    for (const bad of [{ rules: { 'chat-signof': 'off' } }, { failon: 'P1' }, { rules: { 'chat-signoff': 'P4' } }, { overrides: [{ rules: {} }] }]) {
      writeFileSync(join(dir, '.tellsweeprc.json'), JSON.stringify(bad));
      const r = runIn('.');
      assert.equal(r.status, 2, JSON.stringify(bad));
      assert.match(r.stderr, /\.tellsweeprc\.json has a problem/);
    }
    writeFileSync(join(dir, '.tellsweeprc.json'), '{ not json');
    assert.equal(runIn('.').status, 2);
    assert.equal(runIn('.', '--config', 'missing.json').status, 2);
    writeFileSync(join(dir, 'strict.json'), JSON.stringify({ failOn: 'P2' }));
    assert.equal(runIn('.', '--config', 'strict.json').status, 1);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--quiet prints only findings; --stdin checks piped text; --stats reports each rule', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-q-'));
  const pipe = (input, ...a) => spawnSync(process.execPath, [cli, ...a], { encoding: 'utf8', env, cwd: dir, input });
  try {
    writeFileSync(join(dir, 'notes.md'), 'Intro.\n\nI hope this helps!\n');
    const q = run(dir, '--quiet');
    assert.deepEqual(q.stdout.trim().split('\n'), ['P1  chat-signoff             notes.md:3  I hope this helps!']);
    assert.equal(run(join(dir, 'notes.md'), '-q', '--fail-on', 'none').stdout.split('\n').filter(Boolean).length, 1);

    const s = pipe('Certainly! Here is the README you asked for.\n\n# Tool\n', '--stdin', '--stdin-filename', 'docs/README.md', '--json');
    assert.equal(s.status, 1); // P0
    const [scan] = JSON.parse(s.stdout);
    assert.equal(scan.target, 'docs/README.md');
    assert.deepEqual(scan.findings.map((f) => `${f.id} ${f.file}:${f.line}`), ['chat-preamble docs/README.md:1']);
    assert.equal(JSON.parse(pipe('Certainly! Here is it.\n', '--stdin', '--stdin-filename', 'app.png', '--json').stdout)[0].findings.length, 0, 'no rule reads a .png');
    writeFileSync(join(dir, '.tellsweeprc.json'), JSON.stringify({ overrides: [{ files: ['docs/'], rules: { 'chat-preamble': 'off' } }] }));
    assert.equal(pipe('Certainly! Here is it.\n', '--stdin', '--stdin-filename', 'docs/a.md').status, 0, 'the config applies to the path given');
    assert.equal(pipe('', '--stdin').status, 2);
    assert.equal(pipe('', '--stdin', '--stdin-filename', 'a.md', 'notes.md').status, 2);
    assert.equal(pipe('', '--stdin', '--stdin-filename', 'a.md', '--fix').status, 2);
    assert.equal(run(dir, '--stdin-filename', 'a.md').status, 2);

    const st = JSON.parse(run(dir, '--stats', '--json', '--no-config').stdout)[0].stats;
    assert.ok(st.ms >= 0);
    const signoff = st.rules.find((r) => r.id === 'chat-signoff');
    assert.equal(signoff.findings, 1);
    assert.ok(signoff.files >= 1);
    assert.match(run(dir, '--stats', '--no-config').stdout, /--stats; slowest first[\s\S]*chat-signoff/);
    const sarifRun = run(dir, '--stats', '--format', 'sarif', '--no-config');
    assert.doesNotThrow(() => JSON.parse(sarifRun.stdout), 'stats stay out of the SARIF');
    assert.match(sarifRun.stderr, /chat-signoff/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--format junit: findings at the fail-on level fail, the rest pass with their text', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-junit-'));
  try {
    writeFileSync(join(dir, 'notes.md'), 'Intro.\n\nI hope this helps!\n');       // chat-signoff, P1
    writeFileSync(join(dir, 'a.js'), '// Helper functions\nrun();\n');          // section-label-comment, P2
    const r = run(dir, '--format', 'junit', '--fail-on', 'P1');
    assert.equal(r.status, 1);
    assert.match(r.stdout, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n<testsuites name="tellsweep" tests="2" failures="1">/);
    assert.match(r.stdout, /name="chat-signoff \(line 3\)"[^>]*><failure type="P1"/);
    assert.match(r.stdout, /name="section-label-comment \(line 1\)"[^>]*><system-out>P2 section-label-comment/);
    rmSync(join(dir, 'notes.md')); rmSync(join(dir, 'a.js'));
    writeFileSync(join(dir, 'ok.md'), 'Fine & <plain>.\n');
    const clean = run(dir, '--format', 'junit');
    assert.equal(clean.status, 0);
    assert.match(clean.stdout, /tests="1" failures="0"/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('--rules adds a team\'s own rules, and refuses a bad one', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-local-rules-'));
  try {
    mkdirSync(join(dir, 'rules')); mkdirSync(join(dir, 'src')); mkdirSync(join(dir, 'bad'));
    writeFileSync(join(dir, 'rules', 'fixme.mjs'), `export default {
  id: 'fixme-no-ticket', severity: 'P1', what: 'A FIXME with no ticket.', fix: 'Add the ticket: FIXME(ABC-123).',
  files: /\\.js$/, check: (file) => [...file.text.matchAll(/FIXME(?!\\()/g)].map((m) => ({ at: m.index, snippet: 'FIXME' })),
};\n`);
    writeFileSync(join(dir, 'src', 'a.js'), '// FIXME later\nrun();\n// FIXME(ABC-1) fine\n');
    const r = run(join(dir, 'src'), '--rules', join(dir, 'rules'), '--json', '--fail-on', 'P1');
    assert.equal(r.status, 1);
    assert.deepEqual(JSON.parse(r.stdout)[0].findings.map((f) => `${f.id}:${f.line}`), ['fixme-no-ticket:1']);
    assert.equal(run(join(dir, 'src'), '--json').status, 0); // without --rules, nothing
    const listed = JSON.parse(run('--rules', join(dir, 'rules'), '--list-rules', '--category', 'local', '--format', 'json').stdout);
    assert.deepEqual(listed.map((x) => x.id), ['fixme-no-ticket']);
    writeFileSync(join(dir, 'bad', 'clash.mjs'), "export default { id: 'emoji-log', severity: 'P9', what: 'x', fix: 'y', files: /x/, check: () => [] };\n");
    const bad = run(join(dir, 'src'), '--rules', join(dir, 'bad'));
    assert.equal(bad.status, 2);
    assert.match(bad.stderr, /severity should be P0, P1 or P2/);
    assert.match(bad.stderr, /id "emoji-log" is already taken/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('.tellsweeprc.json is found from a subfolder, but not above the git checkout', () => {
  const outer = mkdtempSync(join(tmpdir(), 'tellsweep-up-'));
  try {
    const dir = join(outer, 'repo');
    mkdirSync(join(dir, 'docs', 'deep'), { recursive: true });
    writeFileSync(join(dir, 'docs', 'deep', 'notes.md'), 'I hope this helps!\n'); // chat-signoff, P1
    writeFileSync(join(dir, '.tellsweeprc.json'), JSON.stringify({ failOn: 'P1', ignore: ['docs/deep/skip/'] }));
    mkdirSync(join(dir, 'docs', 'deep', 'skip'));
    writeFileSync(join(dir, 'docs', 'deep', 'skip', 'x.md'), 'I hope this helps!\n');
    const from = (cwd, ...a) => spawnSync(process.execPath, [cli, ...a], { encoding: 'utf8', env, cwd });
    const sub = from(join(dir, 'docs', 'deep'), '.', '--json');
    assert.equal(sub.status, 1, 'failOn P1 from the root config');
    assert.deepEqual(JSON.parse(sub.stdout)[0].findings.map((f) => f.file), ['notes.md'], 'ignore paths stay relative to the config');
    // a config above the top of the checkout belongs to something else
    mkdirSync(join(dir, '.git'));
    rmSync(join(dir, '.tellsweeprc.json'));
    writeFileSync(join(outer, '.tellsweeprc.json'), JSON.stringify({ failOn: 'P1' }));
    assert.equal(from(join(dir, 'docs'), '.').status, 0);
  } finally { rmSync(outer, { recursive: true, force: true }); }
});

// root reads any folder, and Windows has no chmod 000
test('a folder it cannot read: one line and exit 2, not a crash with exit 1', { skip: process.platform === 'win32' || process.getuid?.() === 0 }, async () => {
  const { chmodSync } = await import('node:fs');
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-perm-'));
  try {
    mkdirSync(join(dir, 'locked'));
    writeFileSync(join(dir, 'a.md'), 'Fine.\n');
    chmodSync(join(dir, 'locked'), 0o000);
    const r = run(dir);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /^tellsweep: can't read .*locked \(permission denied\)/);
    assert.equal(r.stderr.trim().split('\n').length, 1);
  } finally {
    // Node 24 and later can't remove a folder it can't list, even with force: open it up first
    chmodSync(join(dir, 'locked'), 0o755);
    rmSync(dir, { recursive: true, force: true });
  }
});

test('--preset agent runs the repo rules only; site the HTML and CSS ones; a named level wins', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-preset-'));
  const runIn = (...a) => spawnSync(process.execPath, [cli, ...a], { encoding: 'utf8', env, cwd: dir });
  const ids = (...a) => [...new Set(JSON.parse(runIn('.', '--json', ...a).stdout)[0].findings.map((f) => f.id))].sort();
  try {
    writeFileSync(join(dir, 'index.html'), '<p>Lorem ipsum dolor sit amet.</p>');   // filler-copy (site)
    writeFileSync(join(dir, 'notes.md'), 'Certainly! Here is the note.\n\nBody.\n');  // chat-preamble (chat)
    writeFileSync(join(dir, 'guide.md'), '## 🚀 Start\n\n## ✅ Done\n');              // md-emoji-heading (prose)
    const agent = ids('--preset', 'agent');
    assert.ok(agent.includes('chat-preamble'));
    assert.ok(!agent.includes('filler-copy') && !agent.includes('md-emoji-heading'), agent.join());
    const site = ids('--preset=site');
    assert.ok(site.includes('filler-copy') && !site.includes('chat-preamble'), site.join());
    writeFileSync(join(dir, '.tellsweeprc.json'), JSON.stringify({ preset: 'agent', rules: { 'md-emoji-heading': 'P2' } }));
    assert.deepEqual(ids().filter((id) => ['chat-preamble', 'md-emoji-heading', 'filler-copy'].includes(id)), ['chat-preamble', 'md-emoji-heading']);
    assert.equal(runIn('.', '--preset', 'nope').status, 2);
    // a preset without the site rules skips the page checks but not a file rule that reads HTML
    writeFileSync(join(dir, 'app.html'), '<script>const k = "' + 'AKIA' + 'Q8ZR3TNW1VKX7YPL' + '";</script>'); // split so the key isn't in this file
    rmSync(join(dir, '.tellsweeprc.json'));
    const withKey = ids('--preset', 'agent');
    assert.ok(withKey.includes('secret-in-code') && !withKey.includes('filler-copy'), withKey.join());
    const listed = runIn('--list-rules', '--preset', 'site').stdout;
    assert.match(listed, /filler-copy/); assert.doesNotMatch(listed, /chat-preamble/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('an unknown option fails --list-rules and --explain too; an option is not taken as the value before it', () => {
  for (const a of [['--list-rules', '--bogus'], ['--explain', 'emoji-log', '--bogus']]) {
    const r = run(...a);
    assert.equal(r.status, 2, a.join(' ')); assert.match(r.stderr, /unknown option --bogus/);
  }
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-flagvalue-'));
  try {
    const r = spawnSync(process.execPath, [cli, '--output', '--json', '.'], { encoding: 'utf8', env, cwd: dir });
    assert.equal(r.status, 2); assert.match(r.stderr, /--output needs a value/);
    assert.ok(!existsSync(join(dir, '--json')));
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('init writes the config and workflow, keeps what is there, and runs a first check', { skip: !hasGit }, () => {
  const dir = repo({ 'notes.md': 'Certainly! Here is the note.\n\nBody.\n' });
  try {
    const r = run('init', dir, '--preset', 'agent');
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /wrote \.tellsweeprc\.json/); assert.match(r.stdout, /wrote \.github\/workflows\/tellsweep\.yml/);
    assert.match(r.stdout, /First check: 1 finding \(1 P0/);
    assert.equal(JSON.parse(readFileSync(join(dir, '.tellsweeprc.json'), 'utf8')).preset, 'agent');
    const version = JSON.parse(readFileSync(join(dirname(cli), 'package.json'), 'utf8')).version;
    assert.match(readFileSync(join(dir, '.github', 'workflows', 'tellsweep.yml'), 'utf8'), new RegExp(`RunTimeAdmin/tellsweep@v${version.replace(/\./g, '\\.')}`));
    writeFileSync(join(dir, '.tellsweeprc.json'), '{ "failOn": "P2" }\n');
    const again = run('init', dir);
    assert.match(again.stdout, /kept \.tellsweeprc\.json/);
    assert.equal(readFileSync(join(dir, '.tellsweeprc.json'), 'utf8'), '{ "failOn": "P2" }\n');
    assert.equal(run('init', dir, '--preset', 'nope').status, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('tellsweep audit: the security pass, then the 16-item checklist with files to read', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-audit-'));
  try {
    mkdirSync(join(dir, 'routes'));
    writeFileSync(join(dir, 'routes', 'orders.js'), 'app.post("/signup", async (req, res) => {\n  const { email, role } = req.body;\n  await User.create({ email, role });\n});\napp.get("/orders/:id", async (req, res) => res.json(await Order.findById(req.params.id)));\napplyCoupon(req.body.coupon);\n');
    const r = spawnSync(process.execPath, [cli, 'audit', dir], { encoding: 'utf8' });
    assert.match(r.stdout, /role-from-request/);
    assert.match(r.stdout, /Audit checklist/);
    assert.match(r.stdout, / 2\. IDOR[^\n]*\[by hand\]\n[^\n]*\n\s+read: [^\n]*routes\/orders\.js/);
    assert.match(r.stdout, / 7\. Coupon reuse/);
    assert.match(r.stdout, / 8\. Role escalation at signup\s+\[1 finding above\]/);
    assert.match(r.stdout, /14\. SQL injection\s+\[rules clean\]/);
    assert.match(r.stdout, /16\. A database open to the browser\s+\[rules clean\]/);
    assert.doesNotMatch(r.stdout, /nothing to read/);
    // a Supabase client with no migrations in the repository: clean means nothing, so the sheet says so
    writeFileSync(join(dir, 'routes', 'db.js'), "import { createClient } from '@supabase/supabase-js';\n");
    assert.match(spawnSync(process.execPath, [cli, 'audit', dir], { encoding: 'utf8' }).stdout, /16\. A database[\s\S]*note: the rules had nothing to read\. The code uses Supabase/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('tellsweep audit --compliance: the compliance rules and the six-item sheet; --preset compliance alone', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-compliance-'));
  try {
    writeFileSync(join(dir, 'index.html'), '<!doctype html><html lang="en"><head><title>x</title><link href="https://fonts.googleapis.com/css2?family=Inter" rel="stylesheet"></head><body></body></html>\n');
    writeFileSync(join(dir, 'app.js'), 'export const x = 1;\n');
    let r = spawnSync(process.execPath, [cli, 'audit', dir], { encoding: 'utf8' });
    assert.doesNotMatch(r.stdout, /google-fonts-remote|Compliance checklist/); // off without the flag
    r = spawnSync(process.execPath, [cli, 'audit', '--compliance', dir], { encoding: 'utf8' });
    assert.match(r.stdout, /google-fonts-remote/);
    assert.match(r.stdout, /Audit checklist[\s\S]*Compliance checklist[\s\S]*C1\. Google Fonts[^\n]*\[1 finding above\][\s\S]*C6\. DMCA/);
    assert.doesNotMatch(r.stdout, /no-title|stock-display-font/); // the HTML is read for the compliance rule, not the site checks
    r = spawnSync(process.execPath, [cli, '--preset', 'compliance', dir], { encoding: 'utf8' });
    assert.match(r.stdout, /google-fonts-remote/);
    assert.equal(r.status, 1); // the compliance preset fails on P2
    assert.doesNotMatch(r.stdout, /Compliance checklist/);
    r = spawnSync(process.execPath, [cli, '--compliance', dir], { encoding: 'utf8' });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /--compliance goes with tellsweep audit/);
    r = spawnSync(process.execPath, [cli, dir], { encoding: 'utf8' });
    assert.doesNotMatch(r.stdout, /google-fonts-remote/); // off by default
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('tellsweep audit --readiness: the operations sheet, reading dot folders the scan skips', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-readiness-'));
  try {
    mkdirSync(join(dir, '.github', 'workflows'), { recursive: true });
    writeFileSync(join(dir, '.github', 'workflows', 'ci.yml'), 'jobs:\n  t:\n    steps:\n      - run: npm test\n');
    writeFileSync(join(dir, 'package.json'), '{ "dependencies": { "express": "^4" } }\n');
    writeFileSync(join(dir, 'server.js'), "app.get('/health', (req, res) => res.send('ok'));\n");
    let r = spawnSync(process.execPath, [cli, 'audit', dir], { encoding: 'utf8' });
    assert.doesNotMatch(r.stdout, /Readiness checklist/); // off without the flag
    r = spawnSync(process.execPath, [cli, 'audit', '--readiness', dir], { encoding: 'utf8' });
    assert.match(r.stdout, /Audit checklist[\s\S]*Readiness checklist[\s\S]*R3\. CI pipeline  \[found\]\n\s+seen: tests run in \.github\/workflows\/ci\.yml/);
    assert.match(r.stdout, /R6\. Health check[^\n]*\[found\]\n\s+seen: server\.js/);
    assert.match(r.stdout, /R1\. Unit and integration tests  \[missing\]/);
    r = spawnSync(process.execPath, [cli, '--readiness', dir], { encoding: 'utf8' });
    assert.equal(r.status, 2);
    assert.match(r.stderr, /--readiness goes with tellsweep audit/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('tellsweep audit: says which languages a clean item\'s rules never read', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-audit-go-'));
  try {
    writeFileSync(join(dir, 'main.go'), 'package main\n\nfunc main() {}\n');
    writeFileSync(join(dir, 'main_test.go'), 'package main\n'); // tests are not app code
    writeFileSync(join(dir, 'app.js'), 'export const x = 1;\n');
    const r = spawnSync(process.execPath, [cli, 'audit', dir], { encoding: 'utf8' });
    assert.match(r.stdout, /Go \(1 file\): \d+ of the \d+ app security rules read it/);
    assert.match(r.stdout, / 8\. Role escalation at signup\s+\[rules clean, but none of them read Go\]/);
    assert.match(r.stdout, /14\. SQL injection\s+\[rules clean\]/); // sql-string-built reads Go
    assert.doesNotMatch(r.stdout, /JavaScript\/TypeScript \(/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('one finding repeated across many files is printed twice, then counted', { skip: !hasGit }, () => {
  const files = {};
  for (let i = 0; i < 7; i++) files[`skill${i}/SKILL.md`] = `---\nname: s${i}\nallowed-tools: Bash\n---\n# Skill ${i}\n`;
  const dir = repo(files);
  const r = run(dir, '--preset', 'agent', '--fail-on', 'none');
  assert.equal((r.stdout.match(/agent-permission-bypass +skill\d\/SKILL\.md/g) || []).length, 2, r.stdout);
  assert.match(r.stdout, /and the same agent-permission-bypass in 5 more files/);
  assert.match(r.stdout, /7 findings/); // the count and the JSON report still have all of them
  const json = JSON.parse(run(dir, '--preset', 'agent', '--fail-on', 'none', '--format', 'json').stdout);
  assert.equal(json[0].findings.filter((f) => f.id === 'agent-permission-bypass').length, 7);
});

test('code copied in from elsewhere (vendor/, third_party/, site-packages/) is not read', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-vendor-'));
  try {
    for (const p of ['vendor/wgpu-hal/src/gles.rs', 'third_party/zlib/notes.md', 'src/lib/vendor/x.md', 'venv/lib/python3.12/site-packages/x/notes.md', 'notes.md']) {
      mkdirSync(dirname(join(dir, p)), { recursive: true });
      writeFileSync(join(dir, p), 'Hope this helps!\n');
    }
    writeFileSync(join(dir, 'vendor.md'), 'Hope this helps!\n'); // a file named vendor is still read
    const r = spawnSync(process.execPath, [cli, dir, '--json'], { encoding: 'utf8' });
    assert.deepEqual(JSON.parse(r.stdout)[0].findings.map((f) => f.file).sort(), ['notes.md', 'vendor.md']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
