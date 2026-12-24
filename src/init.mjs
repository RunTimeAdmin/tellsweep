// tellsweep init: set a repository up in one step.
//   tellsweep init [folder] [--preset agent|site|launch|security|compliance]
// Writes .tellsweeprc.json and .github/workflows/tellsweep.yml (the second only in a git checkout), never over a
// file that is already there. For a folder inside a checkout (a package in a monorepo) the workflow goes to the top of
// the checkout, the only place GitHub reads one, named for the folder and pointed at it. Then it runs a first check
// and says what to do next. Exit 0 when it set things up, 2 for a usage mistake.
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync, realpathSync } from 'node:fs';
import { join, relative } from 'node:path';
import { spawnSync } from 'node:child_process';
import { PRESETS } from './presets.mjs';
import { behindLink } from './links.mjs';

const version = () => JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version;

/* sub: the package's folder inside the checkout (packages/api), or '' for the whole checkout. JSON's quoting is YAML's */
export const workflow = (v, sub = '') => `# Written by tellsweep init. Runs tellsweep on pull requests and on pushes to main.
name: ${sub ? JSON.stringify(`tellsweep ${sub}`) : 'tellsweep'}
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
        with:${sub ? `
          path: ${JSON.stringify(sub)}
          config: ${JSON.stringify(`${sub}/.tellsweeprc.json`)}` : ''}
          changed-only: true      # on pull requests, only the lines they change
          # Everything else (failOn, preset, ignore, rule levels) comes from ${sub ? 'that config' : '.tellsweeprc.json'}.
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
  let dir = null, preset = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--preset' || a.startsWith('--preset=')) {
      if (!a.includes('=') && (i + 1 >= args.length || /^--?[A-Za-z]/.test(args[i + 1]))) { error('tellsweep init: --preset needs a value after it\nRun tellsweep init --help to see the options.'); return 2; }
      preset = a.includes('=') ? a.slice(a.indexOf('=') + 1) : args[++i];
    }
    else if (a === '--help' || a === '-h') { log('tellsweep init [folder] [--preset agent|site|launch|security|compliance]\n\nWrites .tellsweeprc.json and .github/workflows/tellsweep.yml, keeps any that are already there,\nand runs a first check.'); return 0; }
    else if (/^-./.test(a)) { error(`tellsweep init: unknown option ${a}\nRun tellsweep init --help to see the options.`); return 2; }
    else if (dir !== null) { error(`tellsweep init: one folder at a time, not ${dir} and ${a}`); return 2; }
    else dir = a;
  }
  dir ??= '.';
  if (preset !== null && !Object.hasOwn(PRESETS, preset)) { error(`tellsweep init: --preset is ${Object.keys(PRESETS).join(' or ')}, not ${preset || 'empty'}`); return 2; }
  if (!existsSync(dir) || !statSync(dir).isDirectory()) { error(`tellsweep init: there is no folder called ${dir}`); return 2; }

  const wrote = [], kept = [], add = []; // add: what was written, as paths from dir, for git add
  // .native: git gives the long form of a Windows path, and the current folder can be in the short one (RUNNER~1)
  const from = (base, path) => relative(realpathSync.native(base), realpathSync.native(path)).split('\\').join('/');
  // under: the folder rel is in; a file outside dir is named by its path from here
  const put = (rel, text, under = dir) => {
    const path = join(under, rel), shown = under === dir ? rel : `${from('.', under) || '.'}/${rel}`.replace(/^\.\//, '');
    // a link (even one that points nowhere yet) counts as there: writing through it would reach a file outside
    // the folder, and so would a link among the folders on the way
    if (existsSync(path) || behindLink(under, rel)) { kept.push(shown); return; }
    mkdirSync(join(path, '..'), { recursive: true });
    writeFileSync(path, text); wrote.push(shown); add.push(from(dir, path));
  };
  put('.tellsweeprc.json', config(preset));
  const git = (what) => { const r = spawnSync('git', ['-C', dir, 'rev-parse', what], { encoding: 'utf8' }); return r.status === 0 ? r.stdout.replace(/\r?\n$/, '') : ''; };
  const isGit = git('--is-inside-work-tree') === 'true';
  const sub = isGit ? git('--show-prefix').replace(/\/$/, '') : '';
  if (isGit && !sub) put('.github/workflows/tellsweep.yml', workflow(version()));
  // one workflow a package, so running init in the next one doesn't find the first one's file and stop there
  else if (isGit) put(`.github/workflows/tellsweep-${sub.replace(/[^A-Za-z0-9._-]+/g, '-')}.yml`, workflow(version(), sub), git('--show-toplevel'));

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
  const quoted = (p) => (/^[\w./@+-]+$/.test(p) ? p : JSON.stringify(p));
  if (add.length) log(`  git ${dir === '.' ? '' : `-C ${quoted(dir)} `}add ${add.map(quoted).join(' ')} and commit`);
  log('  A pre-commit hook too? See https://github.com/RunTimeAdmin/tellsweep#before-each-commit');
  return 0;
}
