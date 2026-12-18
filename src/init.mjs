// tellsweep init: set a repository up in one step.
//   tellsweep init [folder] [--preset agent|site|launch|security|compliance]
// Writes .tellsweeprc.json and .github/workflows/tellsweep.yml (the second only in a git checkout), never over a
// file that is already there, then runs a first check and says what to do next. Exit 0 when it set things up, 2
// for a usage mistake.
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync, lstatSync } from 'node:fs';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { PRESETS } from './presets.mjs';

const version = () => JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;

export const workflow = (v) => `# Written by tellsweep init. Runs tellsweep on pull requests and on pushes to main.
name: tellsweep
on:
  pull_request:
  push:
    branches: [main]
permissions:
  contents: read
jobs:
  tellsweep:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
        with:
          fetch-depth: 0          # changed-only compares the pull request with its base branch
      - uses: actions/setup-node@8fccf151e3ba8038c300f83b40c8fd1e94f9c5ce # v7.2.0
        with:
          node-version: 22
      # a tag, since a release can't name its own commit; to pin one like the steps above, run
      # git ls-remote https://github.com/RunTimeAdmin/tellsweep refs/tags/v${v} and put the SHA in place of v${v}
      - uses: RunTimeAdmin/tellsweep@v${v}
        with:
          changed-only: true      # on pull requests, only the lines they change
          # Everything else (failOn, preset, ignore, rule levels) comes from .tellsweeprc.json.
`;

export function config(preset) {
  return JSON.stringify({
    $schema: 'https://raw.githubusercontent.com/RunTimeAdmin/tellsweep/main/.tellsweeprc.schema.json',
    failOn: preset === 'security' ? 'P1' : preset === 'compliance' ? 'P2' : 'P0', // the security rules are P1 and P2, the compliance rules P2: P0 would pass them all
    ...(preset && { preset }),
    ignore: [],
  }, null, 2) + '\n';
}

/* returns the exit code */
export function init(args, { cli, log = console.log, error = console.error } = {}) {
  let dir = '.', preset = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--preset' || a.startsWith('--preset=')) preset = a.includes('=') ? a.slice(a.indexOf('=') + 1) : args[++i];
    else if (a === '--help' || a === '-h') { log('tellsweep init [folder] [--preset agent|site|launch|security|compliance]\n\nWrites .tellsweeprc.json and .github/workflows/tellsweep.yml, keeps any that are already there,\nand runs a first check.'); return 0; }
    else if (/^-./.test(a)) { error(`tellsweep init: unknown option ${a}\nRun tellsweep init --help to see the options.`); return 2; }
    else dir = a;
  }
  if (preset !== null && !Object.hasOwn(PRESETS, preset)) { error(`tellsweep init: --preset is ${Object.keys(PRESETS).join(' or ')}, not ${preset || 'empty'}`); return 2; }
  if (!existsSync(dir) || !statSync(dir).isDirectory()) { error(`tellsweep init: there is no folder called ${dir}`); return 2; }

  const wrote = [], kept = [];
  const put = (rel, text) => {
    const path = join(dir, rel);
    // a link (even one that points nowhere yet) counts as there: writing through it would reach a file outside
    // the folder, and so would a link among the folders on the way
    const linked = (p) => { try { return lstatSync(p).isSymbolicLink(); } catch { return false; } };
    const parts = rel.split('/');
    if (existsSync(path) || parts.some((_, i) => linked(join(dir, ...parts.slice(0, i + 1))))) { kept.push(rel); return; }
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, text); wrote.push(rel);
  };
  put('.tellsweeprc.json', config(preset));
  const isGit = spawnSync('git', ['-C', dir, 'rev-parse', '--is-inside-work-tree'], { encoding: 'utf8' }).stdout?.trim() === 'true';
  if (isGit) put('.github/workflows/tellsweep.yml', workflow(version()));

  for (const f of wrote) log(`wrote ${f}`);
  for (const f of kept) log(`kept ${f} (already there)`);
  if (!isGit) log('not a git checkout, so no GitHub Actions workflow; run tellsweep init again after git init');

  // the first check, with the settings just written
  const r = spawnSync(process.execPath, [cli, dir, '--format', 'json', '--config', join(dir, '.tellsweeprc.json')], { encoding: 'utf8', maxBuffer: 1 << 28 });
  let findings = null;
  try { findings = JSON.parse(r.stdout).flatMap((s) => s.findings); } catch { /* the check reports its own problem */ }
  if (!findings) { error(r.stderr.trim() || 'tellsweep init: the first check did not run'); return 2; }
  const n = (s) => findings.filter((f) => f.severity === s).length;
  log(`\nFirst check: ${findings.length} finding${findings.length === 1 ? '' : 's'} (${n('P0')} P0, ${n('P1')} P1, ${n('P2')} P2).`);
  log('\nNext:');
  if (findings.length) log(`  npx tellsweep ${dir === '.' ? '' : dir + ' '}to see them${n('P0') ? '. Fix the P0 ones first: they fail the build' : ''}`);
  if (findings.length - n('P0') > 20) log('  npx tellsweep --write-baseline .tellsweep-baseline.json, then add "baseline": ".tellsweep-baseline.json"\n  to .tellsweeprc.json, to fail only on new findings while you work through the old ones');
  if (wrote.length) log(`  git add ${wrote.join(' ')} and commit`);
  log('  A pre-commit hook too? See https://github.com/RunTimeAdmin/tellsweep#before-each-commit');
  return 0;
}
