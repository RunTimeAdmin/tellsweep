#!/usr/bin/env node
// The other half of the benchmark: how often each rule fires on AI-built code. bench/corpus.mjs counts false alarms
// on human releases from before 2022; this counts hits on a pinned sample of public repos that carry an AI-builder
// marker (a committed CLAUDE.md, AGENTS.md, .cursorrules, .windsurfrules, .github/copilot-instructions.md,
// IMPLEMENTATION_SUMMARY.md, a .bolt folder or lovable-tagger), and puts the two side by side, rule by rule.
//
//   node bench/ai-sample.mjs                     clone the repos in bench/ai-sample.json at their pinned commits (once)
//                                                and print the tables; the human side comes from the bench/corpus.mjs
//                                                clones
//   node bench/ai-sample.mjs --release 0.40.0    the same, with that release from npm in place of this checkout: what
//                                                npx tellsweep@0.40.0 reports, whatever has changed here since
//   node bench/ai-sample.mjs --release 0.40.0 --draw 50
//                                                print only a random draw of findings to read by hand (see draw below)
//   node bench/ai-sample.mjs --write             also save the counts to bench/ai-sample-results.json
//
//   node bench/ai-sample.mjs --release 0.42.0 --list ai-fresh.json --draw 100
//                                                the same draw over another list of repos in bench/
//
// Clones go to bench/.cache/ai, or $TELLSWEEP_BENCH_CACHE/ai, next to the corpus clones. The first run fetches
// about 2 GB. A repo that has gone private or been deleted is skipped and named as missing. A scan that fails stops
// the run, so it can't pass for a missing repo.
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { spawnSync, execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { availableParallelism } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CACHE = resolve(process.env.TELLSWEEP_BENCH_CACHE || join(HERE, '.cache'));
const argv = process.argv.slice(2), args = new Set(argv);
const git = (cwd, ...a) => spawnSync('git', a, { cwd, stdio: 'ignore', env: { ...process.env, GIT_TERMINAL_PROMPT: '0' } }).status === 0;
const stop = (why) => { console.error(why); process.exit(2); };

// the tellsweep to measure: this checkout, or a release installed from npm
let root = join(HERE, '..');
if (args.has('--release')) {
  const version = argv[argv.indexOf('--release') + 1];
  if (!/^\d+\.\d+\.\d+$/.test(version || '')) stop('--release needs a version after it, such as 0.40.0');
  const at = join(CACHE, 'releases', version);
  root = join(at, 'node_modules', 'tellsweep');
  if (!existsSync(root)) {
    mkdirSync(at, { recursive: true });
    spawnSync('npm', ['install', '--ignore-scripts', '--no-audit', '--no-fund', '--prefix', '.', `tellsweep@${version}`], { cwd: at, stdio: 'ignore', shell: process.platform === 'win32' });
    if (!existsSync(root)) stop(`could not install tellsweep ${version} from npm`);
  }
}
const load = (file) => import(pathToFileURL(join(root, file)).href);
const { defaultRules: fileRules } = await load('src/engine.mjs'); // the security rules are off by default and not tells
const { default: allRules } = await load('src/rules/index.mjs');
const { SITE_RULES, SITE_LOOK } = await load('src/site.mjs');
const { siteRoot } = await load('src/site-root.mjs');
const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
const securityRules = allRules.filter((r) => r.category === 'security');

const scan = (dir, ...more) => new Promise((done) => {
  execFile(process.execPath, [join(root, 'tellsweep.mjs'), dir, '--json', '--stats', '--fail-on', 'none', ...more], { maxBuffer: 1 << 29 }, (err, out, log) => {
    if (err) stop(`tellsweep failed on ${dir}: ${log || err.message}`);
    done(JSON.parse(out)[0]);
  });
});
async function lint(dir, security) {
  const { files, findings, stats } = await scan(dir);
  const siteFiles = stats.rules.find((x) => x.id === '(site checks)')?.files || 0;
  const holes = security ? (await scan(dir, '--preset', 'security')).findings.map((f) => f.id) : [];
  return { files, siteFiles, ids: new Set(findings.map((f) => f.id)), findings, holes };
}
// a few scans at a time, results in the order given
async function pool(items, work) {
  const out = [];
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(4, availableParallelism()) }, async () => {
    while (next < items.length) { const i = next++; out[i] = await work(items[i]); }
  }));
  return out;
}
// whether the launch checks take the repository for a website, asked of the committed files
function isWebsite(dir) {
  const ls = spawnSync('git', ['ls-tree', '-r', '-l', '-z', 'HEAD'], { cwd: dir, encoding: 'utf8', maxBuffer: 1 << 28 }).stdout;
  const tree = ls.split('\0').filter(Boolean).map((line) => {
    const [meta, path] = line.split('\t'), [mode, , , size] = meta.split(/ +/);
    return { mode, path, size: Number(size), tracked: true };
  }).filter((f) => f.mode.startsWith('100') && !/(?:^|\/)(?:\.|node_modules\/|(?:vendor|vendored|third[_-]party)\/)/i.test(f.path));
  return Boolean(siteRoot(tree, (p) => { try { return readFileSync(join(dir, p), 'utf8'); } catch { return null; } }));
}

// A random draw for checking accuracy. The table counts a repository once per rule, so the draw does too: it picks from
// every (repository, tell rule) pair that fired, then one finding within the pair. Drawing from raw findings would
// mostly test one rule, since half of them are emoji headings. The order comes from a hash of the version and the
// finding, so the same release gives everyone the same draw. Findings that lead to a key are printed without a place.
const KEYS = new Set(['secret-in-code', 'committed-env-file', 'public-env-secret', 'mcp-inline-secret']);
function draw(n) {
  if (!Number.isInteger(n) || n < 1) stop('--draw needs a number after it, such as 50');
  const rank = (...parts) => createHash('sha256').update([`tellsweep ${version}`, ...parts].join('\n')).digest('hex');
  const least = (list, key) => list.map((x) => [key(x), x]).sort((a, b) => (a[0] < b[0] ? -1 : 1)).map(([, x]) => x);
  const pairs = ai.flatMap((r) => fileRules.filter(({ id }) => r.ids.has(id)).map(({ id }) => ({ repo: r.repo, rule: id, of: r.findings.filter((f) => f.id === id) })));
  const picked = least(pairs, (p) => rank(p.repo, p.rule)).slice(0, n).map(({ repo, rule, of }) => {
    if (KEYS.has(rule)) return { repo: 'withheld', rule };
    const [f] = least(of, (x) => rank(repo, rule, x.file, String(x.line), x.snippet));
    return { repo, rule, file: f.file, line: f.line };
  });
  console.log(JSON.stringify({ tellsweep: version, pairs: pairs.length, drawn: picked }, null, 1));
}

// the AI-built side
const list = args.has('--list') ? argv[argv.indexOf('--list') + 1] : 'ai-sample.json';
if (!/^[\w-]+\.json$/.test(list || '')) stop('--list needs the name of a file in bench/ after it, such as ai-fresh.json');
if (args.has('--write') && list !== 'ai-sample.json') stop('--write saves the counts for ai-sample.json only');
const sample = JSON.parse(readFileSync(join(HERE, list), 'utf8'));
mkdirSync(join(CACHE, 'ai'), { recursive: true });
const missing = [], cloned = [];
for (const { repo, commit } of sample) {
  const dir = join(CACHE, 'ai', repo.replace('/', '_'));
  if (!existsSync(dir)) {
    process.stderr.write(`fetching ${repo}\n`);
    mkdirSync(dir, { recursive: true });
    const ok = git(dir, 'init', '-q') && git(dir, 'fetch', '-q', '--depth', '1', `https://github.com/${repo}.git`, commit) && git(dir, 'checkout', '-q', 'FETCH_HEAD');
    if (!ok) { rmSync(dir, { recursive: true, force: true }); missing.push(repo); continue; }
  }
  cloned.push({ repo, dir });
}

// the human side: the releases bench/corpus.mjs has already cloned
const corpus = JSON.parse(readFileSync(join(HERE, 'corpus.json'), 'utf8')).map(({ name }) => ({ repo: name, dir: join(CACHE, name) }));
for (const { repo, dir } of corpus) if (!existsSync(dir)) stop(`run node bench/corpus.mjs first: ${repo} is not cloned`);

const ai = await pool(cloned, async ({ repo, dir }) => ({ repo, website: isWebsite(dir), ...await lint(dir, !args.has('--draw')) }));
if (args.has('--draw')) { draw(Number(argv[argv.indexOf('--draw') + 1])); process.exit(0); }
const human = await pool(corpus, async ({ repo, dir }) => ({ repo, ...await lint(dir, false) }));

const count = (set, id) => set.filter((r) => r.ids.has(id)).length;
const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : 'n/a');
const aiSite = ai.filter((r) => r.siteFiles), humanSite = human.filter((r) => r.siteFiles);
const rows = (ids, aiSet, humanSet) => ids.map((id) => ({ id, ai: count(aiSet, id), human: count(humanSet, id) }));
const tell = rows(fileRules.map((r) => r.id), ai, human);
const site = rows(Object.keys(SITE_RULES), aiSite, humanSite);

console.log(`## AI-built repos against human releases\n`);
console.log(`tellsweep ${version}. ${ai.length} AI-built repos, ${human.length} human releases from before 2022.\n`);
if (missing.length) console.log(`Missing, gone from GitHub or not reachable: ${missing.join(', ')}\n`);
console.log(`### Tell rules: repos with at least one finding\n`);
console.log('| Rule | Level | AI-built (of ' + ai.length + ') | Human (of ' + human.length + ') |\n|---|---|---|---|');
const level = Object.fromEntries(fileRules.map((r) => [r.id, r.severity]));
for (const r of tell.sort((a, b) => b.ai - a.ai)) console.log(`| \`${r.id}\` | ${level[r.id]} | ${r.ai} (${pct(r.ai, ai.length)}) | ${r.human} |`);
const anyTell = (set) => set.filter((r) => fileRules.some((x) => r.ids.has(x.id))).length;
console.log(`\nAny tell rule: ${anyTell(ai)} of ${ai.length} AI-built repos, ${anyTell(human)} of ${human.length} human releases.`);

console.log(`\n### Site rules: repos with HTML or CSS that have at least one finding\n`);
for (const [title, look] of [['Look and copy signals', true], ['Accessibility, search and quality checks', false]]) {
  console.log(`#### ${title}\n`);
  console.log('| Rule | Level | AI-built (of ' + aiSite.length + ') | Human (of ' + humanSite.length + ') |\n|---|---|---|---|');
  for (const r of site.filter((x) => SITE_LOOK.has(x.id) === look).sort((a, b) => b.ai - a.ai || b.human - a.human)) {
    console.log(`| \`${r.id}\` | ${SITE_RULES[r.id][0]} | ${r.ai} (${pct(r.ai, aiSite.length)}) | ${r.human} (${pct(r.human, humanSite.length)}) |`);
  }
  console.log('');
}

// the counts in docs/launch.md: whole-site checks, on the repositories that are websites
const websites = ai.filter((r) => r.website);
const LAUNCH = ['robots-sitemap', 'no-404-page', 'no-privacy-page', 'no-favicon', 'no-terms-page', 'heavy-image', 'relative-og-image', 'broken-link', 'form-no-validation', 'public-env-secret'];
const launch = LAUNCH.map((id) => ({ id, ai: count(websites, id) }));
console.log(`### Launch checks: AI-built websites with a finding\n\n| Rule | Websites (of ${websites.length}) |\n|---|---|`);
for (const r of launch) console.log(`| \`${r.id}\` | ${r.ai} |`);

// the counts in docs/security.md: the opt-in app security rules
const security = securityRules.map(({ id }) => ({ id, findings: ai.reduce((n, r) => n + r.holes.filter((h) => h === id).length, 0), repos: ai.filter((r) => r.holes.includes(id)).length }));
const anyHole = ai.filter((r) => securityRules.some(({ id }) => r.holes.includes(id))).length;
console.log(`\n### Security rules (--preset security): ${anyHole} of ${ai.length} AI-built repos have a finding\n\n| Rule | Findings | Repositories |\n|---|---|---|`);
for (const r of security.sort((a, b) => b.repos - a.repos || b.findings - a.findings)) console.log(`| \`${r.id}\` | ${r.findings} | ${r.repos} |`);

if (args.has('--write')) {
  const out = {
    tellsweep: version,
    ai: { repos: ai.length, missing, withSiteFiles: aiSite.length, websites: websites.length, anyTell: anyTell(ai), anySecurity: anyHole },
    human: { releases: human.length, withSiteFiles: humanSite.length, anyTell: anyTell(human) },
    tell: Object.fromEntries(tell.map((r) => [r.id, { ai: r.ai, human: r.human }])),
    site: Object.fromEntries(site.map((r) => [r.id, { look: SITE_LOOK.has(r.id), ai: r.ai, human: r.human }])),
    launch: Object.fromEntries(launch.map((r) => [r.id, r.ai])),
    security: Object.fromEntries(security.map((r) => [r.id, { findings: r.findings, repos: r.repos }])),
  };
  writeFileSync(join(HERE, 'ai-sample-results.json'), JSON.stringify(out, null, 1) + '\n');
  console.error('wrote bench/ai-sample-results.json');
}
