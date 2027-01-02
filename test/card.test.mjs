// The grade card (src/card.mjs): the grade comes from the counts as docs/usage.md says, neither card shows a key, the
// path to the folder or a quote from the code, and nothing a repository names itself can add markup to the SVG.
// tellsweep-ok-file chat-preamble elided-code: the tests feed these examples to the CLI
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, basename } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { gradeOf, renderTerminalCard, renderSvgCard, widthOf } from '../src/card.mjs';
import { CATEGORIES } from '../src/engine.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..'), cli = join(root, 'tellsweep.mjs');
const runIn = (cwd, ...args) => spawnSync(process.execPath, [cli, ...args], { encoding: 'utf8', cwd });
const noLinks = process.platform === 'win32'; // symlinks there need Developer Mode
// a Stripe-shaped key, put together at run time so the file itself holds none
const KEY = ['sk', 'live', 'Q7wR2tY9uI3oP5aS8dF1gH4j'].join('_');
const CHAT = "Certainly! Here's the updated README for your project:\n";
const SBOMIX = 'Track MCP servers + CVEs across all your repos: https://sbomix.com';

function folder(files, t) {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-card-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); }
  return dir;
}
const rules = { 'chat-x': { category: 'chat' }, 'secret-x': { category: 'secrets' }, 'code-x': { category: 'code' }, 'prose-x': { category: 'prose' } };
const finding = (severity, id, file = 'a.md', snippet = 'text', line = 1) => ({ severity, id, file, line, snippet });
const scan = (findings, target = '/Users/dana/work/shop') => [{ target, files: 3, findings }];
const both = (scans, options = { rules }) => [renderTerminalCard(scans, options), renderSvgCard(scans, options)];

test('each grade starts and stops where docs/usage.md says', () => {
  const grade = (P0, P1, P2) => gradeOf({ P0, P1, P2 });
  for (const [counts, want] of [
    [[0, 0, 0], 'A+'], [[0, 0, 1], 'A'], [[0, 0, 10], 'A'], [[0, 0, 11], 'B'], [[0, 0, 5000], 'B'],
    [[0, 1, 0], 'B'], [[0, 5, 500], 'B'], [[0, 6, 0], 'C'], [[0, 900, 900], 'C'],
    [[1, 0, 0], 'D'], [[2, 900, 900], 'D'], [[3, 0, 0], 'F'],
  ]) assert.equal(grade(...counts), want, counts.join('/'));
  const table = readFileSync(join(root, 'docs/usage.md'), 'utf8').replace(/\r/g, '');
  for (const row of ['| A+ | Nothing found |', '| A | No P0 or P1, 1 to 10 P2 |', '| B | No P0, and 1 to 5 P1 or more than 10 P2 |', '| C | No P0, more than 5 P1 |', '| D | 1 or 2 P0 |', '| F | 3 or more P0 |']) assert.ok(table.includes(row), row);
});

test('a folder with nothing to check gets no grade, and a clean one gets A+', () => {
  for (const card of both([{ target: 'empty', files: 0, findings: [] }])) { assert.match(card, /n\/a/); assert.doesNotMatch(card, /A\+/); }
  for (const card of both(scan([]))) { assert.match(card, /A\+/); assert.match(card, /Nothing to fix\./); }
});

test('the card shows the worst three: by level, then one of each rule', () => {
  const card = renderTerminalCard(scan([
    finding('P0', 'chat-x', 'one.md'), finding('P0', 'chat-x', 'two.md'), finding('P0', 'secret-x', 'three.js'), finding('P1', 'code-x', 'four.js'),
  ]), { rules });
  const at = ['three.js', 'one.md', 'two.md'].map((f) => card.indexOf(f));
  assert.ok(at[0] > 0 && at[0] < at[1] && at[1] < at[2], card);
  assert.ok(!card.includes('four.js'));
  assert.match(card, /and 1 more finding /);
  assert.match(card, /Rotate the keys first\. Fix the P0s before you ship\./);
});

test('no card shows a key, the path to the folder, a home folder or a quote from code', () => {
  const scans = scan([
    finding('P0', 'chat-x', 'README.md', `Sure! Your key is ${KEY} and it is in /Users/dana/work/shop/a.js`),
    finding('P0', 'secret-x', 'config.js', 'password = "hunter2-hunter2"'), finding('P1', 'code-x', `keys/${KEY}.js`, 'const internalHost = 1'),
  ]);
  for (const card of both(scans)) {
    for (const hidden of [KEY, 'dana', '/work', 'hunter2', 'internalHost']) assert.ok(!card.includes(hidden), `${hidden} in\n${card}`);
    assert.match(card, /shop/);
    assert.match(card, /config\.js:1/);
    assert.match(card, /Sure! Your key is/);
  }
});

test('the box stays square with long names, CJK, emoji and control characters, and every last line fits', () => {
  const cards = [renderTerminalCard(scan([
    finding('P0', 'chat-x', `${'deep/'.repeat(40)}日本語.md`, '你好 👩‍💻 ⚠️ e\u0301 '.repeat(30)), finding('P0', 'prose-x', 'a\u001b[2J\u202e.md', 'x\r\ny\tz'),
  ], `/x/${'very-long-name-'.repeat(12)}`), { rules })];
  for (const category of Object.keys(CATEGORIES)) for (const n of [1, 2]) {
    const card = renderTerminalCard(scan(Array(n).fill(finding('P0', 'any-x'))), { rules: { 'any-x': { category } } });
    assert.match(card, / Fix the P0s? before you ship\. /, category);
    assert.ok(!card.includes('There is something to fix'), `${category} needs a line of its own`);
    cards.push(card);
  }
  for (const card of cards) for (const line of card.split('\n')) assert.equal(widthOf(line), 72, line);
  assert.ok(!cards[0].includes('\u001b') && !cards[0].includes('\u202e'));
  assert.match(cards[0], /日本語\.md:1/); // a long place keeps its end
});

test('the SVG escapes every name and quote, and loads nothing', () => {
  const bad = '</text><script>alert("1")</script>&\'';
  const svg = renderSvgCard(scan([
    finding('P0', 'chat-x', `${bad}.md`, `${bad} \u0000 \ufffe \ud800`), finding('P0', `"><script>`, 'b.md'),
  ], `/x/<img src=x onerror="y">&`), { rules, scope: [`only lines changed since "><script>`] });
  // what is left between the card's own tags has no raw < or ", and every & starts an entity
  const tag = /<(\/?)(svg|title|text|rect|line)((?: [\w:-]+="[^"<>]*")*)(\/?)>/g;
  const between = svg.replace(tag, '');
  assert.ok(!/[<>"']/.test(between), between);
  assert.ok(!/&(?!(?:amp|lt|gt|quot|apos);)/.test(svg));
  assert.ok(!/[\u0000-\u0008\ufffe]/.test(svg) && svg.isWellFormed());
  assert.match(svg, /&lt;script&gt;/);
  assert.match(svg, /&quot;/);
  for (const m of svg.matchAll(tag)) assert.ok(!/ (?:on\w+|href|xlink:href|style|src)=/.test(m[3].replace(/"[^"]*"/g, '""')), m[0]);
  assert.ok(!/url\(|@import/.test(svg));
});

test('--card prints the card alone and keeps the exit code; --card-svg writes the file next to the usual report', (t) => {
  const dir = folder({ 'README.md': CHAT, 'src/app.js': '// ... existing code ...\n' }, t), name = basename(dir);
  const r = runIn(dir, '--card', '--no-config');
  assert.equal(r.status, 1, r.stderr);
  assert.match(r.stdout, new RegExp(`^┌─+┐\n│ ${name} `));
  assert.match(r.stdout, /Grade D {6}P0 2/);
  assert.match(r.stdout, /src\/app\.js:1/);
  assert.ok(!r.stdout.includes(dirname(dir)) && !r.stdout.includes('What they mean'));
  assert.equal(runIn(dir, '--card', '--no-config', '--fail-on', 'none').status, 0);

  const s = runIn(dir, '--json', '--no-config', '--card-svg', 'card.svg');
  assert.equal(s.status, 1, s.stderr);
  assert.equal(JSON.parse(s.stdout)[0].findings.length, 2);
  const svg = readFileSync(join(dir, 'card.svg'), 'utf8');
  assert.ok(svg.startsWith('<svg ') && svg.includes(name) && !svg.includes(dirname(dir)));
  assert.equal(JSON.parse(runIn(dir, '--json', '--no-config').stdout)[0].findings.length, 2, 'a card in the repository is not a finding');
  // over an old card: written again, and a preset is named on it
  assert.equal(runIn(dir, '--no-config', '--preset', 'site', '--card-svg=card.svg').status, 0);
  assert.match(readFileSync(join(dir, 'card.svg'), 'utf8'), /site preset/);
});

test('a config with another format still lets --card print, and a project from several folders names each', (t) => {
  const dir = folder({ '.tellsweeprc.json': '{ "format": "json" }', 'web/README.md': CHAT, 'api/notes.md': 'Plain notes.\n' }, t);
  const r = runIn(dir, 'web', 'api', '--card');
  assert.match(r.stdout, /│ web, api /);
  assert.match(r.stdout, /web\/README\.md:1/);
});

test('--card and --card-svg refuse what they can\'t do, with exit 2 and nothing written', (t) => {
  const dir = folder({ 'README.md': CHAT, 'd.svg/x': '' }, t);
  for (const [args, why] of [
    [['--card', '--json'], /--card is text/], [['--card', '--fix', '--yes'], /run --fix first/], [['audit', '--card'], /--preset security --card/],
    [['--card', '--write-baseline', 'b.json'], /needs a check/], [['--card-svg', 'x.svg', '--list-waivers'], /needs a check/],
    [['--card-svg', 'README.md'], /ending in \.svg/], [['--card-svg='], /ending in \.svg/], [['--card-svg'], /needs a value/],
    [['--card-svg', '--json'], /needs a value/], [['--card-svg', 'd.svg'], /isn't a file/],
  ]) {
    const r = runIn(dir, ...args);
    assert.equal(r.status, 2, args.join(' '));
    assert.match(r.stderr, why);
  }
  assert.equal(readFileSync(join(dir, 'README.md'), 'utf8'), CHAT);
  assert.ok(!existsSync(join(dir, 'x.svg')) && !existsSync(join(dir, 'b.json')));
  assert.equal(runIn(dir, '--card-svg', 'no/such/card.svg').status, 2);
});

test('--card-svg does not write through a link, or into a linked folder', { skip: noLinks }, (t) => {
  const outside = folder({ 'victim.svg': 'ORIGINAL\n' }, t), dir = folder({ 'README.md': CHAT }, t);
  symlinkSync(join(outside, 'victim.svg'), join(dir, 'card.svg'));
  symlinkSync(join(outside, 'new.svg'), join(dir, 'dangling.svg'));
  symlinkSync(outside, join(dir, 'assets'));
  for (const path of ['card.svg', 'dangling.svg', 'assets/victim.svg', 'assets/new.svg', join(dir, 'card.svg')]) {
    const r = runIn(dir, '--card-svg', path);
    assert.equal(r.status, 2, path);
    assert.match(r.stderr, /doesn't write through links/);
  }
  assert.equal(readFileSync(join(outside, 'victim.svg'), 'utf8'), 'ORIGINAL\n');
  assert.ok(!existsSync(join(outside, 'new.svg')));
});

test('the sbomix line shows once, for agent and MCP findings, and only in text a person reads', (t) => {
  const mcp = folder({ '.mcp.json': '{"mcpServers":{"x":{"command":"npx","args":["-y","some-mcp-server"]}}}' }, t), plain = folder({ 'README.md': CHAT }, t);
  const count = (r) => (r.stdout + r.stderr).split(SBOMIX).length - 1;
  assert.equal(count(runIn(mcp, '--no-config')), 1);
  assert.equal(count(runIn(mcp, '--no-config', '--card')), 1);
  assert.equal(count(runIn(plain, '--no-config')), 0);
  assert.equal(count(runIn(mcp, '--no-config', '--quiet')), 0);
  for (const format of ['json', 'github', 'sarif', 'junit', 'markdown']) assert.equal(count(runIn(mcp, '--no-config', '--format', format)), 0, format);
});
