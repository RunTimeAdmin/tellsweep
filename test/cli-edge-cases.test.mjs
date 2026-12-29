// Edge cases fixed in 0.39.0: --fix on mixed line ends, one baseline count for overlapping folders, init inside a monorepo,
// linked folders, waivers in strings and code samples, and what the comment scanner takes for a comment.
// tellsweep-ok-file chat-preamble chat-signoff secret-in-code: the tests feed these examples to the CLI
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, symlinkSync, renameSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lint, fixFiles } from '../src/engine.mjs';
import { waivers } from '../src/waivers.mjs';
import { commentsOf } from '../src/text.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), cli = join(root, 'tellsweep.mjs');
const home = mkdtempSync(join(tmpdir(), 'tellsweep-home-')), gitconfig = join(home, 'gitconfig');
writeFileSync(gitconfig, '');
const env = { ...process.env, HOME: home, USERPROFILE: home, GIT_CONFIG_NOSYSTEM: '1', GIT_CONFIG_GLOBAL: gitconfig };
const runIn = (cwd, ...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', env, cwd });
const git = (dir, ...args) => spawnSync('git', ['-C', dir, ...args], { encoding: 'utf8', env });
const hasGit = spawnSync('git', ['--version']).status === 0;
const noLinks = process.platform === 'win32'; // symlinks there need Developer Mode
const made = [home];
process.on('exit', () => made.forEach((d) => rmSync(d, { recursive: true, force: true })));
function folder(files) {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-038-'));
  made.push(dir);
  for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); }
  return dir;
}

test('--fix on a file with mixed line ends takes the blank line after a preamble too, and leaves the rest as it was', () => {
  const fixed = (text) => fixFiles([{ path: 'a.md', text }])[0]?.text;
  assert.equal(fixed('Here is the updated README:\r\n\r\n# Title\r\n\nBody.\n\nLet me know if you have any questions!\r\n'), '# Title\r\n\nBody.\n\n');
  assert.equal(fixed('Here is the updated README:\n\n# Title\n'), '# Title\n');
});

test('--fix with a baseline counts a finding in two overlapping folders the way a plain run does', () => {
  const dir = folder({ 'sub/debris.md': '# A\n\nI hope this helps!\n', 'sub/kept.md': '# A\n\nThe point is this. Let me know if you have any questions about it.\n' });
  const base = join(home, 'base.json');
  assert.equal(runIn(dir, '.', '--no-config', '--write-baseline', base).status, 0);
  const kept = (...extra) => JSON.parse(runIn(dir, '.', 'sub', '--no-config', '--baseline', base, '--json', ...extra).stdout).map((t) => t.findings.filter((f) => f.file.endsWith('kept.md')).length);
  const plain = kept();
  assert.deepEqual(plain, [0, 1], 'the baseline recorded it once, for one of the two');
  assert.deepEqual(kept('--fix', '--yes'), plain);
  assert.ok(!readFileSync(join(dir, 'sub/debris.md'), 'utf8').includes('hope'));
});

test('init in a package of a monorepo writes the workflow at the top of the checkout, pointed at the package', { skip: !hasGit }, () => {
  const dir = folder({ 'packages/my api/README.md': '# API\n', 'packages/web/README.md': '# Web\n' });
  git(dir, 'init', '-q');
  const r = runIn(join(dir, 'packages/my api'), 'init');
  assert.equal(r.status, 0, r.stderr);
  assert.match(r.stdout, /wrote \.\.\/\.\.\/\.github\/workflows\/tellsweep-packages-my-api\.yml/);
  assert.match(r.stdout, /git add \.tellsweeprc\.json \.\.\/\.\.\/\.github\/workflows\/tellsweep-packages-my-api\.yml/);
  assert.ok(!existsSync(join(dir, 'packages/my api/.github')), 'GitHub reads no workflow there');
  assert.ok(existsSync(join(dir, 'packages/my api/.tellsweeprc.json')));
  const yml = readFileSync(join(dir, '.github/workflows/tellsweep-packages-my-api.yml'), 'utf8');
  assert.match(yml, /\n {10}path: "packages\/my api"\n {10}config: "packages\/my api\/\.tellsweeprc\.json"\n {10}changed-only: true/);
  // the next package gets its own
  assert.match(runIn(dir, 'init', 'packages/web').stdout, /wrote \.github\/workflows\/tellsweep-packages-web\.yml[\s\S]*git -C packages\/web add \.tellsweeprc\.json/);
  // near miss: the top of the checkout keeps the plain name, with no path
  assert.match(runIn(dir, 'init').stdout, /wrote \.github\/workflows\/tellsweep\.yml/);
  assert.doesNotMatch(readFileSync(join(dir, '.github/workflows/tellsweep.yml'), 'utf8'), /\n +(?:path|config):/);
});

test('init takes one folder, and --preset needs a value', () => {
  const dir = folder({ 'a/x.md': '# A\n', 'b/x.md': '# B\n' });
  const two = runIn(dir, 'init', 'a', 'b');
  assert.equal(two.status, 2); assert.match(two.stderr, /one folder at a time/);
  assert.ok(!existsSync(join(dir, 'b/.tellsweeprc.json')));
  for (const args of [['--preset'], ['--preset', '--help']]) { const r = runIn(dir, 'init', ...args); assert.equal(r.status, 2); assert.match(r.stderr, /--preset needs a value/); }
});

test('the readiness sheet reads nothing through a linked folder', { skip: noLinks || !hasGit }, () => {
  const dir = folder({ '.github/workflows/ci.yml': 'on: push\njobs: {t: {steps: [{run: npm test}]}}\n' }), outside = folder({});
  const ci = () => JSON.parse(runIn(dir, 'audit', '--readiness', '--no-config', '--json').stdout)[0].audit.readiness.items.find((x) => x.id === 'R3');
  git(dir, 'init', '-q'); git(dir, 'add', '-A');
  assert.match(ci().seen, /ci\.yml/);
  renameSync(join(dir, '.github/workflows'), join(outside, 'w')); symlinkSync(join(outside, 'w'), join(dir, '.github/workflows'));
  assert.doesNotMatch(String(ci().seen), /tests run in/); // git still lists .github/workflows/ci.yml
});

test('sync-version --check runs through a linked folder too', { skip: noLinks }, () => {
  const link = join(folder({}), 'repo');
  symlinkSync(root, link);
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', `process.argv[1] = ${JSON.stringify(join(link, 'scripts/sync-version.mjs'))}; const { isMain } = await import(${JSON.stringify(new URL('../scripts/is-main.mjs', import.meta.url).href)}); console.log(isMain(${JSON.stringify(new URL('../scripts/sync-version.mjs', import.meta.url).href)}), isMain(${JSON.stringify(new URL('../scripts/make-schema.mjs', import.meta.url).href)}));`], { encoding: 'utf8' });
  assert.equal(r.stdout.trim(), 'true false', r.stderr);
});

const W = 'tellsweep-ok-file secret-in-code: test key, never live';
const counts = (path, text) => waivers([{ path, text }]).length;

test('in HTML and CSS a waiver counts only in a comment', () => {
  for (const [path, text] of [
    ['a.html', `<!-- ${W} --><p>x</p>`], ['a.html', `<script>\n// ${W}\nconst a = 1;</script>`], ['a.html', `<style>/* ${W} */</style>`],
    ['a.html', `{# ${W} #}<p>x</p>`], ['a.html', `{{!-- ${W} --}}`], ['a.html', `{{/* ${W} */}}`], ['a.html', `<%# ${W} %>`], ['a.html', `{% comment %}${W}{% endcomment %}`],
    ['a.html', `<script type="module">/* ${W} */</script>`], ['a.html', `<script type="application/ld+json">{"//": "${W}"}</script>`],
    ['a.css', `a { color: red } /* ${W} */`], ['a.css', `a { background: url(//cdn.example.com/a.png) } /* ${W} */`],
  ]) assert.equal(counts(path, text), 1, text);
  for (const [path, text] of [
    ['a.html', `<script>const s = "${W}";</script>`], ['a.html', `<div data-x="${W}"></div>`], ['a.html', `{# note #}<p>${W}</p>`],
    ['a.css', `a::before { content: "${W}" }`], ['a.css', `a::before { content: "/* ${W} */" }`],
  ]) assert.equal(counts(path, text), 0, text);
});

test('a waiver shown as an example in Markdown keeps no document and never expires on its own', () => {
  const tell = '\n\nI hope this helps!\n', ids = (text) => lint([{ path: 'a.md', text }], { requireReason: true }).map((f) => f.id);
  const waiver = 'tellsweep-ok-file chat-signoff: quoted on purpose here';
  assert.deepEqual(ids(`<!-- ${waiver} -->${tell}`), []);
  assert.deepEqual(ids(`Write \`<!-- ${waiver} -->\` at the top.${tell}`), ['chat-signoff']);
  assert.deepEqual(ids(`\`\`\`html\n<!-- ${waiver} -->\n\`\`\`${tell}`), ['chat-signoff']);
  // the docs of a team that uses expires= started failing the day the example's date passed
  const lapsed = 'tellsweep-ok chat-preamble: legacy report page; owner=@data expires=2020-01-01';
  assert.deepEqual(ids(`\`\`\`js\n// ${lapsed}\n\`\`\`\n`), []);
  assert.deepEqual(ids(`Such as \`${lapsed}\`.\n`), []);
  assert.deepEqual(ids(`<!-- ${lapsed} -->\n`), ['waiver-expired']);
  assert.deepEqual(ids('```js\n// tellsweep-ok chat-preamble\n```\n'), []); // nor for its missing reason
  assert.deepEqual(ids('<!-- tellsweep-ok chat-preamble -->\n'), ['waiver-no-reason']);
});

test('a waiver inside a code block still keeps the line it sits on', () => {
  const key = ['sk', 'live', 'Q7wR2tY9uI3oP5aS8dF1gH4j'].join('_');
  const ids = (note) => lint([{ path: 'a.md', text: `\`\`\`sh\n${note}\nexport STRIPE_KEY=${key}\n\`\`\`\n` }]).map((f) => f.id);
  assert.deepEqual(ids('# set the key'), ['secret-in-code']);
  assert.deepEqual(ids('# tellsweep-ok secret-in-code: a made-up key for the docs'), []);
});

test('the comment scanner reads past a regex literal and a template inside a template', () => {
  const comments = (text, path = 'a.js') => commentsOf(path, text).map((c) => c.text);
  assert.deepEqual(comments('const q = /[\'"`]/; // one\nf();\n// two\n'), ['// one', '// two']);
  assert.deepEqual(comments('x.replace(/[/*]/g, ""); // one\n'), ['// one']);
  assert.deepEqual(comments('const u = /https?:\\/\\//.test(s); // one\n'), ['// one']);
  assert.deepEqual(comments('const u = `${tls ? `https://${h}` : ``}/x`; // one\n'), ['// one']);
  assert.deepEqual(comments('const u = `${s.replace(/"/g, \'\')}`; // one\n// two\n'), ['// one', '// two']);
  // near misses: divisions, a comment after an operator, JSX, a template that never closes, and languages without either
  assert.deepEqual(comments('const r = a / b; // "one" / two\n'), ['// "one" / two']);
  assert.deepEqual(comments('const r = (a + b) / 2 / c; // one\n'), ['// one']);
  assert.deepEqual(comments('const r = // one\n  /* two */ 3;\n'), ['// one', '/* two */']);
  assert.deepEqual(comments('<div>{/* one */}</div>\n// two\n', 'a.jsx'), ['/* one */', '// two']);
  assert.deepEqual(comments('const s = `${a; // one\n'), []);
  assert.deepEqual(comments('x := `${` // one\n', 'a.go'), ['// one']);
});

test('a minified script with a hash in its name is skipped like any minified script', () => {
  const debris = '// Certainly! Here is the updated code\nlet a = 1;\n';
  const dir = folder({ 'lib.min.dc5e7f18c8d3.js': debris, 'lib.min.js': debris, 'lib.admin.js': debris });
  assert.deepEqual(JSON.parse(runIn(dir, '--no-config', '--json').stdout)[0].findings.map((f) => f.file), ['lib.admin.js']);
});

test('the Action passes format, output and max-file-size on', { skip: noLinks }, () => {
  const script = readFileSync(join(root, 'action.yml'), 'utf8').split(/\n {6}run: \|\n/)[1].replace(/^ {8}/gm, '');
  const dir = folder({ 'a.md': 'Certainly! Here is the plan.\n\n# Plan\n' });
  const act = (vars) => spawnSync('bash', ['-c', script], { cwd: dir, encoding: 'utf8', env: { ...env, GITHUB_ACTION_PATH: root, TELLSWEEP_PATH: '.', TELLSWEEP_NO_CONFIG: 'true', ...vars } });
  const plain = act({});
  assert.equal(plain.status, 1); assert.match(plain.stdout, /^::error file=a\.md,line=1/m);
  const s = act({ TELLSWEEP_FORMAT: 'sarif', TELLSWEEP_OUTPUT: 'out.sarif' });
  assert.equal(s.status, 1, 'the step still fails on a finding');
  assert.equal(JSON.parse(readFileSync(join(dir, 'out.sarif'), 'utf8')).runs[0].results[0].ruleId, 'chat-preamble');
  assert.equal(act({ TELLSWEEP_MAX_FILE_SIZE: '0.00001' }).status, 0);
});
