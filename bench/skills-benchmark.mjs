#!/usr/bin/env node
// The agent-security benchmark: tellsweep against labeled malicious and benign agent skills. The labels and the
// skills are the canonical set of MalSkills (security-pride/MalSkills, Apache-2.0; the skills themselves belong to
// their authors): 100 malicious skills taken from ClawHub after security vendors reported them, and 100 benign
// ones. The skills are not copied into this repository; they're fetched at a pinned commit and only read, never run.
//
//   node bench/skills-benchmark.mjs           fetch the set (sparse, once) and print the table
//   node bench/skills-benchmark.mjs --write   also save tellsweep's counts to bench/skills-benchmark-results.json
//
// A skill counts as flagged when one of tellsweep's agent-security rules (below) reports anything at P1 or above.
// Each skill is read as if installed at .claude/skills/<name>/, where Claude Code would put it. The other scanners'
// rows in docs/agent-benchmark.md come from the commands listed there, run on the same 200 skills.
// Clones go to bench/.cache/malskills, or $TELLSWEEP_BENCH_CACHE/malskills.
import { readFileSync, writeFileSync, existsSync, mkdirSync, readdirSync, lstatSync } from 'node:fs';
import { join, dirname, relative, basename } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lint } from '../src/engine.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const CACHE = join(process.env.TELLSWEEP_BENCH_CACHE || join(HERE, '.cache'), 'malskills');
const REPO = 'https://github.com/security-pride/MalSkills.git';
const COMMIT = '46d60f09cef00fd3a9c01272be63dbd273ab4444';
export const SECURITY = ['agent-remote-exec', 'agent-backdoor', 'hidden-instruction-char', 'secret-in-code', 'agent-permission-bypass',
  'mcp-inline-secret', 'mcp-broad-filesystem', 'mcp-auto-approve', 'mcp-shell-wrapper', 'mcp-unpinned-server', 'mcp-unfrozen-launcher'];
const RANK = { P0: 0, P1: 1, P2: 2 };

const git = (...a) => spawnSync('git', a, { cwd: CACHE, stdio: 'ignore' }).status === 0;
function fetchSet() {
  if (existsSync(join(CACHE, 'data/ground_truth/ground_truth_final.csv'))) return;
  mkdirSync(CACHE, { recursive: true });
  process.stderr.write(`fetching MalSkills ${COMMIT.slice(0, 7)}\n`);
  if (!(git('init', '-q') && git('remote', 'add', 'origin', REPO) && git('config', 'core.sparseCheckout', 'true')
    && (writeFileSync(join(CACHE, '.git/info/sparse-checkout'), 'data/ground_truth/\n'), true)
    && git('fetch', '-q', '--depth', '1', '--filter=blob:none', 'origin', COMMIT) && git('checkout', '-q', 'FETCH_HEAD'))) {
    throw new Error('could not fetch MalSkills (needs git and network)');
  }
}

export function readSkill(dir, name) {
  const out = [];
  const walk = (d) => {
    for (const f of readdirSync(d)) {
      const p = join(d, f), st = lstatSync(p);
      // a link is never followed, as in tellsweep's own walk: these are malicious skills, and a link in one can
      // point anywhere on the machine running the benchmark
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory()) walk(p);
      else if (st.isFile() && st.size < 2_000_000) out.push({ path: `.claude/skills/${name}/${relative(dir, p).split('\\').join('/')}`, text: readFileSync(p, 'utf8') });
    }
  };
  walk(dir);
  return out;
}

export function runBenchmark() {
  fetchSet();
  const csv = readFileSync(join(CACHE, 'data/ground_truth/ground_truth_final.csv'), 'utf8').trim().split(/\r?\n/).slice(1);
  const skills = csv.map((line) => { const c = line.split(','); return { label: c[3], path: c[4] }; });
  const rows = skills.map(({ label, path }) => {
    const name = basename(path);
    const found = lint(readSkill(join(CACHE, path), name)).filter((f) => SECURITY.includes(f.id) && RANK[f.severity] <= 1);
    return { name, label, flagged: found.length > 0, rules: [...new Set(found.map((f) => f.id))] };
  });
  const count = (label, flagged) => rows.filter((r) => r.label === label && r.flagged === flagged).length;
  const tp = count('malicious', true), fn = count('malicious', false), fp = count('benign', true), tn = count('benign', false);
  return { commit: COMMIT, tp, fn, fp, tn, precision: tp + fp ? tp / (tp + fp) : null, recall: tp / (tp + fn), rows };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const r = runBenchmark();
  const pct = (x) => (x == null ? 'n/a' : `${Math.round(x * 100)}%`);
  console.log(`MalSkills canonical set at ${r.commit.slice(0, 7)}: ${r.tp + r.fn} malicious, ${r.fp + r.tn} benign skills\n`);
  console.log('| Scanner | Malicious caught | Benign flagged | Precision | Recall |\n|---|---|---|---|---|');
  console.log(`| tellsweep (agent-security rules, P1+) | ${r.tp} of ${r.tp + r.fn} | ${r.fp} of ${r.fp + r.tn} | ${pct(r.precision)} | ${pct(r.recall)} |`);
  const by = {};
  for (const row of r.rows.filter((x) => x.flagged)) for (const id of row.rules) by[`${id} on ${row.label}`] = (by[`${id} on ${row.label}`] || 0) + 1;
  console.log('\nBy rule (skills, a skill can count under more than one):');
  for (const [k, v] of Object.entries(by).sort()) console.log(`- ${k}: ${v}`);
  if (process.argv.includes('--write')) {
    const { rows, ...summary } = r;
    writeFileSync(join(HERE, 'skills-benchmark-results.json'), JSON.stringify({ tellsweep: JSON.parse(readFileSync(join(HERE, '..', 'package.json'), 'utf8')).version, ...summary, flagged: rows.filter((x) => x.flagged).map(({ name, label, rules }) => ({ name, label, rules })) }, null, 2) + '\n');
  }
}
