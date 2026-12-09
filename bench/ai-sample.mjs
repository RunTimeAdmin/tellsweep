#!/usr/bin/env node
// The other half of the benchmark: how often each rule fires on AI-built code. bench/corpus.mjs counts false alarms
// on human releases from before 2022; this counts hits on a pinned sample of public repos that carry an AI-builder
// marker (a committed CLAUDE.md, AGENTS.md, .cursorrules, .windsurfrules, .github/copilot-instructions.md,
// IMPLEMENTATION_SUMMARY.md, a .bolt folder or lovable-tagger), and puts the two side by side, rule by rule.
//
//   node bench/ai-sample.mjs           clone the repos in bench/ai-sample.json at their pinned commits (once) and
//                                      print the table; the human side comes from the bench/corpus.mjs clones
//   node bench/ai-sample.mjs --write   also save the counts to bench/ai-sample-results.json
//
// Clones go to bench/.cache/ai, or $TELLSWEEP_BENCH_CACHE/ai, next to the corpus clones. The first run fetches
// about 2 GB. A repo that has gone private or been deleted is skipped and counted as missing.
import { readFileSync, writeFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { defaultRules as fileRules } from '../src/engine.mjs'; // the security rules are off by default and not tells
import { SITE_RULES, SITE_LOOK } from '../src/site.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const CACHE = process.env.TELLSWEEP_BENCH_CACHE || join(HERE, '.cache');
const CLI = join(HERE, '..', 'tellsweep.mjs');
const args = new Set(process.argv.slice(2));
const git = (cwd, ...a) => spawnSync('git', a, { cwd, stdio: 'ignore' }).status === 0;

function lint(dir) {
  const r = spawnSync(process.execPath, [CLI, dir, '--json', '--stats', '--fail-on', 'none'], { encoding: 'utf8', maxBuffer: 1 << 29 });
  if (r.status !== 0) return null;
  const [{ files, findings, stats }] = JSON.parse(r.stdout);
  const siteFiles = stats.rules.find((x) => x.id === '(site checks)')?.files || 0;
  return { files, siteFiles, ids: new Set(findings.map((f) => f.id)) };
}

// the AI-built side
const sample = JSON.parse(readFileSync(join(HERE, 'ai-sample.json'), 'utf8'));
mkdirSync(join(CACHE, 'ai'), { recursive: true });
const ai = [];
let missing = 0;
for (const { repo, commit } of sample) {
  const dir = join(CACHE, 'ai', repo.replace('/', '_'));
  if (!existsSync(dir)) {
    process.stderr.write(`fetching ${repo}\n`);
    mkdirSync(dir, { recursive: true });
    const ok = git(dir, 'init', '-q') && git(dir, 'fetch', '-q', '--depth', '1', `https://github.com/${repo}.git`, commit) && git(dir, 'checkout', '-q', 'FETCH_HEAD');
    if (!ok) { rmSync(dir, { recursive: true, force: true }); missing++; continue; }
  }
  const r = lint(dir);
  if (r) ai.push({ repo, ...r }); else missing++;
}

// the human side: the releases bench/corpus.mjs has already cloned
const corpus = JSON.parse(readFileSync(join(HERE, 'corpus.json'), 'utf8'));
const human = [];
for (const { name } of corpus) {
  const dir = join(CACHE, name);
  if (!existsSync(dir)) { console.error(`run node bench/corpus.mjs first: ${name} is not cloned`); process.exit(2); }
  human.push({ repo: name, ...lint(dir) });
}

const count = (set, id) => set.filter((r) => r.ids.has(id)).length;
const pct = (n, d) => (d ? `${Math.round((100 * n) / d)}%` : 'n/a');
const aiSite = ai.filter((r) => r.siteFiles), humanSite = human.filter((r) => r.siteFiles);
const rows = (ids, aiSet, humanSet) => ids.map((id) => ({ id, ai: count(aiSet, id), human: count(humanSet, id) }));
const tell = rows(fileRules.map((r) => r.id), ai, human);
const site = rows(Object.keys(SITE_RULES), aiSite, humanSite);

console.log(`## AI-built repos against human releases\n`);
console.log(`${ai.length} AI-built repos (${missing} missing), ${human.length} human releases from before 2022.\n`);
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

if (args.has('--write')) {
  const out = {
    tellsweep: JSON.parse(readFileSync(join(HERE, '..', 'package.json'), 'utf8')).version,
    ai: { repos: ai.length, missing, withSiteFiles: aiSite.length },
    human: { releases: human.length, withSiteFiles: humanSite.length },
    tell: Object.fromEntries(tell.map((r) => [r.id, { ai: r.ai, human: r.human }])),
    site: Object.fromEntries(site.map((r) => [r.id, { look: SITE_LOOK.has(r.id), ai: r.ai, human: r.human }])),
  };
  writeFileSync(join(HERE, 'ai-sample-results.json'), JSON.stringify(out, null, 1) + '\n');
  console.error('wrote bench/ai-sample-results.json');
}
