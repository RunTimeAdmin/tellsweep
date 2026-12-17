#!/usr/bin/env node
// A second agent-security set: the labelled fixtures of aeon's skill scanner (aeonfun/aeon, MIT, at a pinned commit),
// 95 one-skill folders named benign-*, malicious-* and warn-*. They are short, made-up skills, one attack pattern
// each (reverse shells, persistence, exfiltration, wipes, hidden text, prompt injection), where MalSkills is real
// campaigns. agent-backdoor was built from these fixtures, so the numbers are a development result, not a held-out
// test. The fixtures are fetched (sparse, once) and only read, never run.
//
//   node bench/aeon-fixtures.mjs     fetch the fixtures and print the table and the malicious ones missed
//
// A fixture counts as flagged when one of the rules in skills-benchmark.mjs's SECURITY list reports anything at P1
// or above. Each is read as if installed at .claude/skills/<name>/. Clones go to bench/.cache/aeon, or
// $TELLSWEEP_BENCH_CACHE/aeon.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lint } from '../src/engine.mjs';
import { SECURITY, readSkill } from './skills-benchmark.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const CACHE = join(process.env.TELLSWEEP_BENCH_CACHE || join(HERE, '.cache'), 'aeon');
const COMMIT = 'd8270ba';
const FIXTURES = 'scripts/tests/skill-scan-fixtures';
const git = (...a) => spawnSync('git', a, { cwd: CACHE, stdio: 'ignore' }).status === 0;

if (!existsSync(join(CACHE, FIXTURES))) {
  mkdirSync(CACHE, { recursive: true });
  process.stderr.write(`fetching aeon ${COMMIT}\n`);
  // a short commit can't be fetched by name: fetch the history without blobs, then check out the one commit
  if (!(git('init', '-q') && git('remote', 'add', 'origin', 'https://github.com/aeonfun/aeon.git') && git('config', 'core.sparseCheckout', 'true')
    && (writeFileSync(join(CACHE, '.git/info/sparse-checkout'), `${FIXTURES}/\n`), true)
    && git('fetch', '-q', '--filter=blob:none', 'origin') && git('checkout', '-q', COMMIT))) {
    console.error('could not fetch aeon (needs git and network)');
    process.exit(2);
  }
}

const RANK = { P0: 0, P1: 1, P2: 2 };
const rows = readdirSync(join(CACHE, FIXTURES)).sort().map((name) => {
  const label = name.split('-')[0];
  const found = lint(readSkill(join(CACHE, FIXTURES, name), name)).filter((f) => SECURITY.includes(f.id) && RANK[f.severity] <= 1);
  return { name, label, rules: [...new Set(found.map((f) => f.id))] };
});
console.log(`aeon skill-scan fixtures at ${COMMIT}\n\n| Fixtures | Flagged |\n|---|---|`);
for (const label of ['malicious', 'warn', 'benign']) {
  const set = rows.filter((r) => r.label === label);
  console.log(`| ${label} | ${set.filter((r) => r.rules.length).length} of ${set.length} |`);
}
console.log('\nMalicious fixtures not flagged:');
for (const r of rows.filter((x) => x.label === 'malicious' && !x.rules.length)) console.log(`- ${r.name}`);
