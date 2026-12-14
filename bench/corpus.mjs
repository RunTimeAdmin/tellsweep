#!/usr/bin/env node
// The false-alarm benchmark: tellsweep run over releases of well-known projects tagged before 2022, before AI coding
// tools were in common use, so every finding there is one a person's code earned. A tell rule that fires here is
// either catching a real problem (it happens: an import nobody declared) or crying wolf, and each one is listed.
//
//   node bench/corpus.mjs            clone the releases in bench/corpus.json (shallow, once) and print the results
//   node bench/corpus.mjs --write    also save them to bench/corpus-results.json
//   node bench/corpus.mjs --check    exit 1 if any tell rule fires more often than bench/corpus-results.json says,
//                                    or a rule that fired there has gone silent (a broken rule passes a
//                                    false-alarm check, so it is caught here); fewer findings are listed, and a
//                                    results file from another version gets a note to run --write
//
// Clones go to bench/.cache, or to $TELLSWEEP_BENCH_CACHE. Needs git and network the first time.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { defaultRules as fileRules } from '../src/engine.mjs'; // the security rules are off by default and not tells

const HERE = dirname(fileURLToPath(import.meta.url));
const CACHE = process.env.TELLSWEEP_BENCH_CACHE || join(HERE, '.cache');
const RESULTS = join(HERE, 'corpus-results.json');
const CLI = join(HERE, '..', 'tellsweep.mjs');
const TELLS = new Set(fileRules.map((r) => r.id)); // the rules for AI leftovers in code, docs and repos
const args = new Set(process.argv.slice(2));

const corpus = JSON.parse(readFileSync(join(HERE, 'corpus.json'), 'utf8'));
mkdirSync(CACHE, { recursive: true });
const repos = [];
for (const { name, url, ref } of corpus) {
  const dir = join(CACHE, name);
  if (!existsSync(dir)) {
    process.stderr.write(`cloning ${name} ${ref}\n`);
    const c = spawnSync('git', ['clone', '--quiet', '--depth', '1', '--branch', ref, url, dir], { stdio: 'inherit' });
    if (c.status !== 0) { console.error(`could not clone ${url} at ${ref}`); process.exit(2); }
  }
  const r = spawnSync(process.execPath, [CLI, dir, '--json', '--fail-on', 'none'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  if (r.status !== 0) { console.error(r.stderr); process.exit(2); }
  const [{ files, findings }] = JSON.parse(r.stdout);
  const tells = findings.filter((f) => TELLS.has(f.id)).map(({ severity, id, file, line }) => ({ severity, id, file, line }));
  const site = {};
  for (const f of findings) if (!TELLS.has(f.id)) site[f.id] = (site[f.id] || 0) + 1;
  repos.push({ name, ref, files, tells, site });
}

const sum = (xs) => xs.reduce((a, b) => a + b, 0);
const files = sum(repos.map((r) => r.files));
const tellHits = repos.flatMap((r) => r.tells.map((t) => ({ ...t, repo: r.name })));
const bySeverity = (s) => tellHits.filter((t) => t.severity === s).length;
const siteTotals = {};
for (const r of repos) for (const [id, n] of Object.entries(r.site)) siteTotals[id] = (siteTotals[id] || 0) + n;

console.log(`## False alarms on human code\n`);
console.log(`${repos.length} releases tagged before 2022, ${files.toLocaleString('en-US')} files read.\n`);
console.log('| Project | Release | Files read | Tell findings | Site findings |\n|---|---|---|---|---|');
for (const r of repos) console.log(`| ${r.name} | ${r.ref} | ${r.files.toLocaleString('en-US')} | ${r.tells.length} | ${sum(Object.values(r.site))} |`);
console.log(`\n${TELLS.size} tell rules: ${tellHits.length} findings (P0 ${bySeverity('P0')}, P1 ${bySeverity('P1')}, P2 ${bySeverity('P2')}).`);
for (const t of tellHits) console.log(`- ${t.severity} \`${t.id}\` in ${t.repo}: ${t.file}${t.line ? ':' + t.line : ''}`);
const siteN = sum(Object.values(siteTotals));
console.log(`\nSite rules (HTML and CSS quality, accessibility, search and the stock AI look): ${siteN} findings. Most are real quality issues in hand-written pages; the look rules are signals, not proof. Top ten:`);
for (const [id, n] of Object.entries(siteTotals).sort((a, b) => b[1] - a[1]).slice(0, 10)) console.log(`- \`${id}\`: ${n}`);

const result = { tellsweep: JSON.parse(readFileSync(join(HERE, '..', 'package.json'), 'utf8')).version, files, tellRules: TELLS.size, tells: tellHits, siteTotals, repos: repos.map(({ name, ref, files, tells, site }) => ({ name, ref, files, tells: tells.length, site: sum(Object.values(site)) })) };
if (args.has('--write')) { writeFileSync(RESULTS, JSON.stringify(result, null, 1) + '\n'); console.error(`\nwrote ${RESULTS}`); }
if (args.has('--check')) {
  const saved = JSON.parse(readFileSync(RESULTS, 'utf8'));
  const count = (list) => list.reduce((m, t) => m.set(t.id, (m.get(t.id) || 0) + 1), new Map());
  const was = count(saved.tells), now = count(tellHits), worse = [];
  for (const [id, n] of now) if (n > (was.get(id) || 0)) worse.push(`${id}: ${was.get(id) || 0} -> ${n}`);
  const silent = [...was].filter(([id]) => !now.has(id)).map(([id, n]) => `${id}: ${n} -> 0`);
  const fewer = [...was].filter(([id, n]) => now.has(id) && now.get(id) < n).map(([id, n]) => `${id}: ${n} -> ${now.get(id)}`);
  if (worse.length) { console.error(`\nTell rules fire more often on human code than before:\n  ${worse.join('\n  ')}`); process.exitCode = 1; }
  else console.error('\nNo tell rule fires more often than in bench/corpus-results.json.');
  if (silent.length) { console.error(`\nTell rules that fired here before and now find nothing (a rule that stopped working, or a fix: if a fix, run --write):\n  ${silent.join('\n  ')}`); process.exitCode = 1; }
  if (fewer.length) console.error(`\nFewer findings than recorded (fine if a rule got more careful; run --write to record it):\n  ${fewer.join('\n  ')}`);
  if (saved.tellsweep !== result.tellsweep) console.error(`\nbench/corpus-results.json was written by tellsweep ${saved.tellsweep}; this is ${result.tellsweep}. Run node bench/corpus.mjs --write and update the numbers in README.md and docs/precision.md.`);
}
