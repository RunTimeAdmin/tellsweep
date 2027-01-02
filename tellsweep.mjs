#!/usr/bin/env node
// tellsweep: finds AI slop in code, docs and websites. Also checks agent settings, app security and launch readiness.
//
//   node tellsweep.mjs <folder or file>... [--fix [--yes | --dry-run]] [--fail-on P0|P1|P2|none]
//                      [--format text|json|github|sarif|junit|markdown|fix-prompt] [--changed <ref>] [--require-reason]
//                      [--staged] [--baseline <file>] [--write-baseline <file>] [--output <file>] [--max-warnings <n>]
//                      [--config <file> | --no-config] [--rules <folder>] [--max-file-size <MB>] [--quiet] [--stats]
//                      [--summary-output <file>] [--fix --diff] [--card] [--card-svg <file>]
//   node tellsweep.mjs --stdin --stdin-filename <path> [options]   (text from standard input, for editors)
//   node tellsweep.mjs --list-rules [--category <c>] | --explain <rule>
//   node tellsweep.mjs --list-waivers [folder or file]... [--format json]
//
// Settings can also come from .tellsweeprc.json here or in a folder above, up to the top of the git checkout
// (src/config.mjs reads it); a flag on the command line wins.
// Exit code 1 when anything must be fixed (P0, or the --fail-on level, or past --max-warnings), 0 otherwise, 2 when
// it couldn't check: a usage mistake, a bad config file, or a file or folder it can't read.
// The checks live in src/: site.mjs holds the HTML and CSS checks, src/rules/ holds the ones that read one file
// at a time. CONTRIBUTING.md says how to add one.
import { readFileSync, readSync, readdirSync, statSync, lstatSync, writeFileSync, appendFileSync, existsSync, realpathSync } from 'node:fs';
import { join, relative, basename, resolve, dirname, sep, isAbsolute } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { RULES, RULE_INFO, CATEGORIES, DOCS, catalog, ruleInfo, lint, lintSite, lintFiles, fixFiles, isSiteFile, isClassFile, fileRules, SITE_RULES } from './src/engine.mjs';
import { loadLocalRules } from './src/local-rules.mjs';
import { sarif, junit, markdown, makeBaseline, baselineFilter, baselineProblem, printable } from './src/report-formats.mjs';
import { renderTerminalCard, renderSvgCard, cardFileProblem } from './src/card.mjs';
import { unifiedDiff } from './src/diff.mjs';
import { maskSecrets } from './src/rules/secret-in-code.mjs';
import { waivers, isExpired } from './src/waivers.mjs';
import { lineOf } from './src/site.mjs';
import { fixPrompt } from './src/fix-prompt.mjs';
import { FORMATS, ignoreMatcher, configProblems, levelFor } from './src/config.mjs';
import { PRESETS, inPreset } from './src/presets.mjs';
import { RENAMED } from './src/renamed.mjs';
import { within } from './src/time-limit.mjs';
import { siteRoot } from './src/site-root.mjs';
import { init } from './src/init.mjs';
import { isLink, behindLink, readPlain } from './src/links.mjs';
import { askYesNo, someoneThere } from './src/ask.mjs';
import { auditSheet, auditItems, languageNotes, COMPLIANCE, COMPLIANCE_TITLE, COMPLIANCE_FOOTER } from './src/audit.mjs';
import { readinessSheet, readinessItems, projectOf } from './src/readiness.mjs';

export { RULES, lint, lintSite, lintFiles, fixFiles, ignoreMatcher };

/* the files git would commit under a folder (tracked, or new and not ignored); null when it is not a git checkout */
function gitFiles(dir) {
  const r = spawnSync('git', ['-C', dir, 'ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  return r.status === 0 ? new Set(r.stdout.split('\0').filter(Boolean)) : null;
}

/* the files a target holds that some check reads. HTML and CSS are read as before: everywhere but dot folders and
   node_modules. Other files go to the rules in src/rules/ that ask for them, minus what .gitignore leaves out and
   anything over 1 MB (generated); dot folders only for rules marked dotfiles, since that is where tools keep state. */
/* .tellsweepignore at the folder's root: paths tellsweep skips, such as test fixtures full of tells on purpose.
   One pattern a line, relative to that root (src/config.mjs reads the patterns). */
/* Files saved on Windows: a byte-order mark and CRLF line ends are set aside before the rules read a file (they
   match line ends as \n), and put back when --fix writes it. A file with mixed line ends is read as it is. */
export function loadText(path, raw) {
  const bom = raw.startsWith('\uFEFF'), body = bom ? raw.slice(1) : raw;
  const crlf = body.includes('\r\n') && !/(?:^|[^\r])\n/.test(body);
  return { path, text: crlf ? body.replace(/\r\n/g, '\n') : body, ...(bom && { bom }), ...(crlf && { crlf }) };
}
export const saveText = (file, text) => (file?.bom ? '\uFEFF' : '') + (file?.crlf ? text.replace(/\n/g, '\r\n') : text);
const readJson = (path) => JSON.parse(readFileSync(path, 'utf8').replace(/^\uFEFF/, ''));

/* size caps, in bytes: a page or stylesheet over SITE_MAX is skipped and named in a note (a 16 MB page holds
   hundreds of thousands of repeated findings and a SARIF file ten times its size); another file over CODE_MAX is
   taken to be generated and skipped quietly, unless it was named on the command line. --max-file-size <MB> sets both. */
const SITE_MAX = 2 << 20, CODE_MAX = 1 << 20;

/* standard input as bytes, or null once it passes the cap: it stops reading there, so a stream that never ends
   can't fill the memory */
function readStdin(cap) {
  const parts = [], buf = Buffer.alloc(1 << 16);
  let size = 0;
  for (;;) {
    let n;
    try { n = readSync(0, buf, 0, buf.length, null); } catch (e) {
      if (e.code === 'EOF') break; // Windows, for a pipe that has closed
      if (e.code !== 'EAGAIN') throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 10); // nothing written yet
      continue;
    }
    if (!n) break;
    if ((size += n) > cap) return null;
    parts.push(Buffer.from(buf.subarray(0, n)));
  }
  return Buffer.concat(parts);
}

/* a folder of someone else's code, copied in (cargo vendor, Go modules, Composer, a jQuery plugin), or a
   Python virtual environment's installed packages: what it holds
   was not written in this project, so it is not read. .tellsweepignore can't bring it back; check it upstream. */
const VENDORED = /^(?:vendor|vendored|third[_-]party|site-packages)$/i;

/* minified scripts, also with a content hash in the name (jquery.min.dc5e7f18c8d3.js, as Django's collectstatic writes) */
const MINIFIED = /\.min(?:[.-][0-9a-f]{6,64})?\.[cm]?js$/i;

function targetFiles(target, staged, maxBytes, rules = fileRules, noIgnoreFile = false) {
  const stat = statSync(target), isDir = stat.isDirectory(), root = isDir ? target : join(target, '..');
  // disk: the path read, kept for --fix to write back to (as bytes for a name that is not UTF-8, which the shown
  // path can't spell); not enumerable, so it stays out of JSON
  const read = (p, rel) => Object.defineProperty(loadText(rel, staged?.(rel) ?? readFileSync(p, 'utf8')), 'disk', { value: p });
  if (!isDir) {
    const name = basename(target);
    if (stat.size > (maxBytes ?? (isSiteFile(name) ? SITE_MAX : CODE_MAX))) return Object.assign([], { skipped: [{ path: name, size: stat.size }] });
    return [read(target, name)];
  }
  const committed = gitFiles(target), list = [];
  list.skipped = []; // pages and stylesheets over the size cap
  // every file's name and size, for the whole-site checks (src/site-root.mjs): a favicon, a 404 page, heavy images
  list.tree = [];
  const ignored = ignoreMatcher((!noIgnoreFile && readPlain(join(target, '.tellsweepignore'))) || '');
  // names are read as bytes: a name that is not UTF-8 (a Windows code page en dash) would not survive the round trip
  // through a string, and the file would look gone. Such a path is kept as bytes for the reads; its shown name has
  // a replacement character
  const walk = (dir, inDot, relDir) => {
    for (const raw of readdirSync(dir, { encoding: 'buffer' })) {
      const name = raw.toString('utf8');
      if (name === '.git' || name === 'node_modules') continue;
      const p = typeof dir === 'string' && Buffer.from(name).equals(raw) ? join(dir, name) : Buffer.concat([Buffer.from(dir), Buffer.from(sep), raw]);
      const rel = (relDir ? relDir + '/' : '') + name, dot = inDot || name.startsWith('.');
      if (ignored(rel)) continue;
      const st = lstatSync(p);
      // a link is never followed: it can point outside the folder (or loop back into it), and a link inside the
      // folder points at a file the walk reads anyway
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory()) { if (!VENDORED.test(name)) walk(p, dot, rel); continue; }
      if (!st.isFile()) continue; // a named pipe or a socket: reading one waits for something to write to it
      if (!dot) list.tree.push({ path: rel, size: st.size, tracked: !committed || committed.has(rel) });
      if (!dot && isSiteFile(rel)) {
        if (st.size > (maxBytes ?? SITE_MAX)) list.skipped.push({ path: rel, size: st.size });
        else list.push(read(p, rel));
        continue;
      }
      if (MINIFIED.test(name) || (committed && !committed.has(rel))) continue;
      const reads = rules.filter((r) => r.files.test(rel) && (!dot || r.dotfiles));
      const classes = !dot && isClassFile(rel); // Tailwind class lists, read by src/site-classes.mjs
      if (!reads.length && !classes) continue;
      const pathOnly = !classes && reads.every((r) => r.pathOnly);
      if (!pathOnly && st.size > (maxBytes ?? CODE_MAX)) continue;
      list.push(pathOnly ? { path: rel, text: '' } : read(p, rel));
    }
  };
  walk(target, false, relative(root, target).split('\\').join('/'));
  return list;
}

/* what a folder target says about the site as a whole (src/site-root.mjs); a single file has no root. A folder
   that is not a website still has its robots.txt read, for a robots.txt that blocks every crawler. */
function rootOf(target, files) {
  if (!statSync(target).isDirectory()) return undefined;
  const read = (rel) => readPlain(join(target, rel));
  const site = siteRoot(files.tree || [], read);
  if (site) return site;
  const robots = readdirSync(target).find((n) => n.toLowerCase() === 'robots.txt');
  return robots ? { website: false, robots: read(robots), robotsPath: robots } : undefined;
}

const SAME_FILES = 5;
const FIXTURES = /(?:^|\/)(?:fixtures?|__fixtures__)\//i;

/* quiet: the findings only, without the header and count lines */
function report(target, files, findings, print, quiet = false) {
  const nHtml = files.filter((f) => /\.html?$/i.test(f.path)).length, nCss = files.filter((f) => isSiteFile(f.path)).length - nHtml;
  const nOther = files.length - nHtml - nCss;
  if (!quiet) print(`\n${target}  (${nHtml} HTML, ${nCss} CSS${nOther ? `, ${nOther} other` : ''})`);
  const shown = new Map();
  // one fact in many files (gstack's 67 skills each say "allowed-tools: Bash") is printed twice, then counted
  const same = new Map();
  // only a fact said once a file: a rule that quotes a short pattern (.catch(() => null)) several times a file
  // keeps every file listed
  const perFile = new Map();
  for (const f of findings) if (f.file) {
    const k = f.id + '|' + f.snippet, n = (perFile.get(k + '|' + f.file) || 0) + 1; perFile.set(k + '|' + f.file, n);
    if (!same.has(k)) same.set(k, new Set());
    if (n === 1) same.get(k).add(f.file); else same.get(k).repeated = true;
  }
  const grouped = new Map();
  for (const f of findings) {
    const g = f.file && same.get(f.id + '|' + f.snippet);
    if (g && !g.repeated && g.size >= SAME_FILES) {
      const k = f.id + '|' + f.snippet, n = (grouped.get(k) || 0) + 1; grouped.set(k, n);
      if (n > 2) continue;
      print(`  ${f.severity}  ${f.id.padEnd(24)} ${f.file}${f.line ? ':' + f.line : ''}  ${f.snippet}`);
      if (n === 2) print(`      and the same ${f.id} in ${g.size - 2} more files`);
      continue;
    }
    const key = f.file + '|' + f.id, n = (shown.get(key) || 0) + 1; shown.set(key, n);
    if (n > 3) continue;
    const where = f.file ? `${f.file}${f.line ? ':' + f.line : ''}` : '(whole site)';
    print(`  ${f.severity}  ${f.id.padEnd(24)} ${where}  ${f.snippet}`);
    if (n === 3) { const rest = findings.filter((g) => g.file + '|' + g.id === key).length - 3; if (rest > 0) print(`      and ${rest} more ${f.id} in ${f.file}`); }
  }
  const count = (s) => findings.filter((f) => f.severity === s).length;
  // test fixtures are often sloppy on purpose (a page written to fail a lint): say so once, when they are most of it
  const inFixtures = findings.filter((f) => f.file && FIXTURES.test(f.file)).length;
  if (!quiet && inFixtures >= 50 && inFixtures * 5 >= findings.length) print(`  ${inFixtures} of these are in fixtures/ folders. If those are made to fail on purpose, skip them: "ignore": ["**/fixtures/"] in .tellsweeprc.json`);
  if (!quiet) print(findings.length ? `  ${findings.length} finding${findings.length === 1 ? '' : 's'}: ${count('P0')} must fix (P0), ${count('P1')} should fix (P1), ${count('P2')} nice to fix (P2)` : '  clean');
}

const USAGE = `tellsweep [folder or file]... [options]
tellsweep init [--preset agent|site|launch|security|compliance]
tellsweep audit [folder]... [options]

  init writes a .tellsweeprc.json and a GitHub Actions workflow, keeps any that are already there,
  and runs a first check. (A folder called init: tellsweep ./init)
  audit runs --preset security, then prints a 16-item app audit checklist: for each item the rules that
  cover it, what to check by hand, and the files to read (docs/audit.md). audit --compliance adds the
  compliance rules and a 6-item legal-risk checklist (GDPR fonts, session replay, CAN-SPAM, auto-renewal,
  COPPA, DMCA): engineering triage, not legal advice. audit --readiness adds a 23-item operations
  sheet: tests, e2e, CI, dependency updates, error tracking, a health check, account deletion,
  migrations, foreign-key indexes, staging, backups, load tests, a threat model, invariants, fuzz tests,
  automated PR review, an incident plan, a key list, admin access, a package install
  delay, pinned Actions, secret scanning and an AI spending cap, each found, missing or by hand
  with the file that shows it.

  With no folder or file it checks the current folder. Exit code 1 when a finding reaches --fail-on,
  2 when it couldn't check (a mistake in the command or the config, or a folder it can't read),
  0 otherwise.

  --fix            remove debris: chat preambles and sign-off lines, ChatGPT citation markers, comments
                   written to the chat, box-drawing banners, and committed AI-tool, backup and .env
                   files (untracked and added to .gitignore, never deleted). Copy and design are left alone.
                   It shows every change first and asks before it makes any. With nobody to ask (CI, a
                   hook, a pipe) it changes nothing and exits 2, unless you add --yes
  --yes            with --fix, make the changes without asking: for a script
  --dry-run        with --fix, say what would change and change nothing
  --diff           with --fix, also show each change as a unified diff, before the report (capped at
                   200 lines a file). With --dry-run nothing is written; with --format json each target
                   gets a diffs list
  --fail-on <P>    exit 1 when there is a finding at this level or worse: P0 (the default; P1 with
                   --preset security and tellsweep audit), P1, P2 or none
  --format <f>     text (default), json, github (annotations on a pull request), sarif (for
                   GitHub code scanning and other dashboards), junit (test reports in GitLab,
                   Jenkins, Azure Pipelines and CircleCI), markdown (a summary for a person to read), or
                   fix-prompt (the findings as a prompt to paste into Claude Code or Cursor: what each
                   rule means, how to fix it and where, with keys masked)
  --summary-output <file>
                   also add a Markdown summary to this file (appended, so it can be
                   $GITHUB_STEP_SUMMARY): counts by level, the rules found, the first 20 findings
  --card           print a grade card instead of the report: a letter from A+ to F worked out from the
                   counts (docs/usage.md has the table), and the three worst findings. It names the
                   folder, never the path to it. The exit code stays the same
  --card-svg <file>
                   also write the card as an .svg file, for a README or a pull request
  --json           the same as --format json
  --changed <ref>  report only lines changed since <ref> (a branch, tag or commit), plus uncommitted
                   changes: the way to adopt tellsweep on an old repository
  --staged         report only what the next commit adds: the lines staged with git add, read from git's
                   index rather than the working copy. For a pre-commit hook
  --preset <name>  run one part of tellsweep: agent (pasted chat, AI tool files, keys, MCP and agent
                   settings, code leftovers), site (the HTML and CSS checks), launch (a website's
                   pre-launch checklist, docs/launch.md), security (an app security pass,
                   docs/security.md) or compliance (Google Fonts from Google, session replay that
                   records inputs, marketing email with no unsubscribe link; docs/audit.md).
                   Default: everything but the security and compliance rules
  --require-reason a tellsweep-ok waiver keeps a finding only when it says why, in three words or more
                   (tellsweep-ok emoji-log: the emoji are the brand); one that doesn't is a P1 finding
                   of its own (waiver-no-reason). For strict CI.
  --no-waivers     tellsweep-ok comments keep nothing: every finding is reported. With --no-ignore-file and
                   --no-config, for a gate on code you didn't write, so it can't switch off its own check
  --no-ignore-file don't read .tellsweepignore
  --baseline <f>   leave out findings already recorded in this baseline file, so CI fails only on new
                   ones. Findings are matched by rule, file and text, not line, so moved code stays known.
                   P0 findings are always reported.
  --write-baseline <f>
                   record today's findings (all but P0) in a baseline file and exit 0
  --output <file>  write the report to this file instead of the screen, in any --format
  --max-file-size <MB>
                   skip larger files (default: 2 MB for HTML and CSS, which are then named on stderr;
                   1 MB for other files, taken to be generated). Raise it for a page that really is that big
  --max-warnings <n>
                   also exit 1 when more than n findings are below the --fail-on level: the way to
                   hold the line on an old repository while the count comes down
  --config <file>  read settings from this file instead of .tellsweeprc.json (found in this folder or
                   the nearest one above it, up to the top of the git checkout; flags still win)
  --rules <folder> add your own rules: each .mjs file in the folder is one, written like those in
                   src/rules/ (see CONTRIBUTING.md). Repeat for more folders. Rule files are code
                   and run like your tests do: name only a folder you trust
  --no-config      ignore .tellsweeprc.json
  --quiet          only the findings: no headers, counts or "What they mean"
  --stats          how long each rule took, how many files it read and what it found
  --stdin --stdin-filename <path>
                   check text piped in instead of files on disk; the path (it needn't exist) decides
                   which rules apply. For editors and other tools
  --list-rules     every rule: its severity, id and what it catches (--format json for JSON)
  --list-waivers   every tellsweep-ok waiver in the folders: file, line, rules, reason, owner=,
                   expires= and whether it has expired (--format json for JSON). Checks nothing else
  --category <c>   with --list-rules, only one kind: chat, tool-files, secrets, mcp, agent, code, prose,
                   site or waivers
  --explain <rule> what one rule catches and how to fix it
  --version, -v    the version of tellsweep
  --help, -h       this list`;


/* a file name as git writes it in a diff header: plain, with a tab after it when it holds a space, or in double quotes
   with C escapes when it holds a quote, a backslash or a control character ("b/we\\"ird.js") */
const ESCAPES = { a: '\x07', b: '\b', t: '\t', n: '\n', v: '\v', f: '\f', r: '\r' };
const diffName = (s) => (s.startsWith('"') ? s.slice(1, s.lastIndexOf('"')).replace(/\\([0-7]{3}|.)/g, (_, e) => (e.length === 3 ? String.fromCharCode(parseInt(e, 8)) : ESCAPES[e] ?? e)) : s.replace(/\t$/, ''));
/* the lines each file gains in a git diff, as path => Set of line numbers. Each @@ header says how many lines follow,
   and those are stepped over unread: an added line that says "++ b/app.js" shows in the diff as "+++ b/app.js", and
   taken for a file header it would hide what the pull request changes in app.js */
function diffLines(text) {
  const out = new Map();
  let file = null, removed = 0, added = 0;
  for (const line of text.split('\n')) {
    if (removed > 0 || added > 0) {
      if (line[0] === '-') removed--; else if (line[0] === '+') added--; else if (line[0] !== '\\') { removed--; added--; } // a context line counts on both sides
      continue;
    }
    if (line.startsWith('diff --git ')) { file = null; continue; }
    if (line.startsWith('+++ ')) { const name = diffName(line.slice(4)); file = name.startsWith('b/') ? name.slice(2) : null; if (file && !out.has(file)) out.set(file, new Set()); continue; }
    const m = /^@@ -\d+(?:,(\d+))? \+(\d+)(?:,(\d+))? @@/.exec(line);
    if (!m) continue;
    removed = m[1] === undefined ? 1 : +m[1]; added = m[3] === undefined ? 1 : +m[3];
    if (file) for (let i = 0; i < added; i++) out.get(file).add(+m[2] + i);
  }
  return out;
}

/* --changed: the lines each file gained since ref (its merge base with HEAD), counting uncommitted work, keyed by
   path relative to the target. A new file maps to null: every line counts. Returns null when git can't answer. */
/* --staged (ref null): the lines each file gains in the next commit, from git's index; new files count whole */
function changedLines(target, ref) {
  const dir = statSync(target).isDirectory() ? target : join(target, '..');
  // names as typed (core.quotePath=false), and the a/ b/ prefixes fixed whatever diff.noprefix or
  // diff.mnemonicPrefix say, so the "+++ b/" line always parses
  const git = (...a) => spawnSync('git', ['-C', dir, '-c', 'core.quotePath=false', ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });
  // --text: a .gitattributes in the pull request can mark a file as binary, and git then lists no changed lines
  const DIFF = ['--text', '--no-textconv', '--no-ext-diff', '--src-prefix=a/', '--dst-prefix=b/', '-U0', '--inter-hunk-context=0', '--no-color', '--no-renames', '--relative'];
  let diff;
  if (ref === null) {
    diff = git('diff', '--cached', ...DIFF);
    if (diff.status !== 0) return null;
  } else {
    const base = git('merge-base', '--end-of-options', ref, 'HEAD');
    if (base.status !== 0) return null;
    diff = git('diff', ...DIFF, base.stdout.trim(), '--');
    if (diff.status !== 0) return null;
  }
  const out = diffLines(diff.stdout);
  if (ref === null) return out; // an untracked file isn't in the commit
  // new files git doesn't track yet
  for (const f of git('ls-files', '-z', '--others', '--exclude-standard').stdout.split('\0').filter(Boolean)) out.set(f, null);
  return out;
}

const onChanged = (changed) => (f) => {
  if (!f.file || !changed.has(f.file)) return false;
  const lines = changed.get(f.file);
  return lines === null || !f.line || lines.has(f.line);
};

/* --staged: (path relative to the target) => the file's text in git's index, for the files the commit changes */
function indexReader(target, changed) {
  const dir = statSync(target).isDirectory() ? target : join(target, '..');
  return (rel) => {
    if (!changed.has(rel)) return undefined;
    const r = spawnSync('git', ['-C', dir, 'show', `:./${rel}`], { encoding: 'utf8', maxBuffer: 1 << 28 });
    return r.status === 0 ? r.stdout : undefined;
  };
}

/* a path as a .gitignore line that matches that path and nothing else: [ ] * ? and \ mean something in a pattern, so
   /app/[id]/page.tsx.bak on its own would match app/i/ and app/d/, and never the file it names */
const ignoreLine = (path) => '/' + path.replace(/[\\*?[\]]/g, '\\$&');

/* does the file still hold what was read from it? */
function unchanged(disk, file) {
  try { return readFileSync(disk, 'utf8') === saveText(file, file.text); } catch { return false; }
}

/* is the file on disk UTF-8? In any other encoding (Latin-1, say) each byte that isn't UTF-8 was read as U+FFFD, and
   writing the text back would put that in the file for good, on lines --fix never meant to touch */
function isUtf8(disk) {
  try { const raw = readFileSync(disk); return Buffer.from(raw.toString('utf8')).equals(raw); } catch { return true; } // gone since it was read: unchanged() says so
}

/* takes a path out of git's index and leaves the file on disk; with dryRun, only asks git whether it would. Returns
   null when git did, 'absent' when git doesn't hold the path (a new file, or no repository), or else why git refused.
   --literal-pathspecs: a committed file can be named ":!x.bak", which git rm reads as "everything but x.bak" */
function untrack(root, path, dryRun) {
  const r = spawnSync('git', ['--literal-pathspecs', '-C', root, 'rm', ...(dryRun ? ['-n'] : []), '-r', '--cached', '-q', '--', path.replace(/\/$/, '')], { encoding: 'utf8', env: { ...process.env, LC_ALL: 'C' } });
  if (r.status === 0) return null;
  if (path.includes('\uFFFD')) return "its name isn't UTF-8. Run git rm --cached on it yourself"; // the name shown isn't the name git has
  if (/did not match any files|not a git repository/.test(r.stderr)) return 'absent';
  if (/staged content different/.test(r.stderr)) return 'its staged copy differs from both the last commit and the file on disk. Commit or unstage it, then run --fix again';
  return `git said: ${(r.stderr || r.error?.message || 'nothing').trim().split('\n')[0]}`;
}

/* --fix: write the cleaned files and untrack committed tool files. Returns lines for the report.
   diffs, when given (--diff), gains { file, diff, truncated } for each file changed, .gitignore included; file is
   the path as seen from where tellsweep runs (prefix, then the path inside the target). The list returned has a count,
   changes: a note that something was left alone isn't one. maxLines caps each diff. */
function applyFixes(target, files, findings, dryRun, requireReason, rulesOn, diffs, prefix = '.', rules = fileRules, maxLines = 200) {
  const isDir = statSync(target).isDirectory(), root = isDir ? target : join(target, '..'), notes = Object.assign([], { changes: 0 });
  const shown = (p) => (prefix && prefix !== '.' ? `${prefix}/${p}` : p);
  const addDiff = (p, before, after) => { if (!diffs) return; const d = unifiedDiff(shown(p), before, after, { maxLines }); if (d.text) diffs.push({ file: shown(p), diff: maskSecrets(d.text), truncated: d.truncated }); }; // a key on a context line is masked, as in a finding's snippet
  for (const f of files.flatMap((file) => fixFiles([file], { requireReason, rules: rulesOn(file.path) }))) {
    const before = files.find((x) => x.path === f.path), disk = before.disk ?? join(root, f.path);
    // a file named on the command line is read as given, and may be a link; --fix never writes through one
    if (isLink(disk)) { notes.push(`left ${f.path} alone: it is a link, and --fix doesn't write through links`); continue; }
    if (!isUtf8(disk)) { notes.push(`left ${f.path} alone: it isn't UTF-8, and writing it back would damage its other characters. Save it as UTF-8, then run --fix again`); continue; }
    // the question can sit unanswered while someone edits the file: writing then would undo their edit
    if (!dryRun && !unchanged(disk, before)) { notes.push(`left ${f.path} alone: it changed after tellsweep read it. Run --fix again`); continue; }
    notes.changes++;
    notes.push(`${dryRun ? 'would clean' : 'cleaned'} ${f.path} (${f.removed} removed)`);
    addDiff(f.path, before.text, f.text);
    if (!dryRun) writeFileSync(disk, saveText(before, f.text));
  }
  const untracks = new Set(rules.filter((r) => r.untracks).map((r) => r.id)); // a --rules rule can untrack too
  const tools = [...new Set(findings.filter((x) => untracks.has(x.id)).map((x) => x.untrack || x.file))]; // a folder ends in /
  if (tools.length && isDir) {
    const ignore = join(root, '.gitignore'), linked = isLink(ignore) || (existsSync(ignore) && !lstatSync(ignore).isFile()), had = !linked && existsSync(ignore) ? readFileSync(ignore, 'utf8') : '';
    // a name with a line break would add lines of its own to .gitignore ("a\n!*"): it is untracked, and left for a person
    const odd = tools.filter((t) => /[\r\n]/.test(t));
    if (odd.length) notes.push(`left ${odd.length} file name${odd.length === 1 ? '' : 's'} with a line break out of .gitignore: add ${odd.length === 1 ? 'it' : 'them'} yourself`);
    const lines = had.split(/\r?\n/), listed = (t) => lines.includes(ignoreLine(t).slice(1)) || lines.includes(ignoreLine(t)), refused = new Set();
    for (const t of tools) {
      const why = untrack(root, t, dryRun);
      if (why === 'absent') {
        if (odd.includes(t) || linked || listed(t)) continue; // nothing to take out of git, and no line to add
        notes.changes++;
        notes.push(`${dryRun ? 'would add' : 'added'} ${t} to .gitignore (git doesn't track it)`);
        continue;
      }
      if (why) { refused.add(t); notes.push(`${dryRun ? "can't" : "couldn't"} untrack ${t}: ${why}`); continue; }
      const env = findings.some((x) => x.file === t && x.id === 'committed-env-file');
      notes.changes++;
      notes.push(`${dryRun ? 'would untrack' : 'untracked'} ${t} (the file stays on disk${env ? '; rotate any secret in it, git history still has it' : ''})`);
    }
    const add = tools.filter((t) => !odd.includes(t) && !refused.has(t) && !listed(t));
    const nl = had.includes('\r\n') ? '\r\n' : '\n';
    if (add.length && linked) notes.push(`left .gitignore alone: ${isLink(ignore) ? 'it is a link, and --fix doesn\'t write through links' : 'it isn\'t a file'}. Add ${add.map(ignoreLine).join(', ')} ${isLink(ignore) ? 'to the file it points to ' : ''}yourself`);
    else if (add.length) {
      const added = (had && !had.endsWith('\n') ? nl : '') + `# AI tool, backup and .env files (tellsweep --fix)${nl}` + add.map(ignoreLine).join(nl) + nl;
      addDiff('.gitignore', had.replace(/\r\n/g, '\n'), (had + added).replace(/\r\n/g, '\n'));
      if (!dryRun) appendFileSync(ignore, added); // appended, so the lines already there keep their bytes
    }
  }
  return notes;
}

/* .tellsweeprc.json in the folder tellsweep runs from, or the nearest folder above it, so a run from a subfolder
   still gets the team's settings. The search stops at the top of the git checkout (the folder holding .git). */
export function findConfig(from) {
  for (let dir = resolve(from); ; dir = dirname(dir)) {
    const file = join(dir, '.tellsweeprc.json');
    if (existsSync(file) || isLink(file)) return file; // a link is found, then refused, so it can't pass in silence
    if (existsSync(join(dir, '.git')) || dirname(dir) === dir) return null;
  }
}

/* a file or folder the walk can't open (no permission, gone mid-run): one line naming it, then exit 2, so a build
   can tell "couldn't check" apart from "found problems" (exit 1) */
function cannotRead(e) {
  // a file no rule should take this long over (src/time-limit.mjs)
  if (e?.code === 'TELLSWEEP_TOO_SLOW') {
    complain(`tellsweep: ${e.message}, so the check stopped. ${e.file ? 'That file' : 'A file it read'} may be made to hold it up. If it's yours and harmless, skip it in .tellsweepignore.`);
    process.exit(2);
  }
  if (!e?.code || !e.syscall || !e.path) throw e;
  const why = { EACCES: 'permission denied', EPERM: 'permission denied', ENOENT: 'it went away during the run', ELOOP: 'too many links' }[e.code] ?? e.code;
  complain(`tellsweep: can't read ${e.path} (${why}). Fix its permissions, or skip it in .tellsweepignore.`);
  process.exit(2);
}

// messages quote file names and settings from the code being checked
function complain(s) { console.error(printable(s)); }

const SHEET_LIMIT = 120_000; // milliseconds for a list made from every file at once
const LEVEL = { P0: 0, P1: 1, P2: 2 };
const SITE_IDS = new Set(Object.keys(SITE_RULES));
const ANNOTATION = { P0: 'error', P1: 'warning', P2: 'notice' };
const esc = (s) => String(s).replace(/%/g, '%25').replace(/\r/g, '%0D').replace(/\n/g, '%0A');
const escProp = (s) => esc(s).replace(/:/g, '%3A').replace(/,/g, '%2C');

// run as a command, including through npm's bin link (a symlink), but not when imported
const isMain = () => { try { return import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href; } catch { return false; } };
if (process.argv[1] && isMain()) await main();

// process.exit() only for usage mistakes; elsewhere set exitCode and return, since exit cuts off output still going
// down a pipe (macOS drops long JSON that way)
async function main() {
  if (process.argv[2] === 'init') { process.exitCode = init(process.argv.slice(3), { cli: process.argv[1] }); return; }
  // tellsweep audit: the security preset, then the checklist (src/audit.mjs)
  const audit = process.argv[2] === 'audit';
  const args = audit ? ['--preset', 'security', ...process.argv.slice(3)] : process.argv.slice(2), targets = [];
  // null: not on the command line, so .tellsweeprc.json or the default decides
  let format = null, failOn = null, fix = false, dryRun = false, yes = false, changedRef = null, staged = false, requireReason = null, bad = null;
  let baselineFile = null, writeBaseline = null, listRules = false, explain = null, output = null, maxWarnings = null;
  let category = null, preset = null, maxFileSize = null;
  let configFile = null, noConfig = false, quiet = false, stats = false, stdin = false, stdinName = null;
  let noWaivers = false, noIgnoreFile = false;
  let summaryOutput = null, showDiff = false, listWaivers = false, compliance = false, readiness = false, card = false, cardSvg = null;
  const ruleDirs = [];
  let noValue = null, unknown = null;
  for (let i = 0; i < args.length; i++) {
    // an option at the very end with nothing after it is a mistake, not "use the default": --fail-on alone used to
    // fall back to P0 and pass
    const a = args[i], value = () => {
      if (a.includes('=')) return a.slice(a.indexOf('=') + 1);
      if (i + 1 >= args.length) { noValue ??= a; return undefined; }
      // the next word is another option (--output --json .), not the value: a file really named --json goes in
      // as --output=--json
      if (/^--?[A-Za-z]/.test(args[i + 1])) { noValue ??= a; return undefined; }
      return args[++i];
    };
    // --name or --name=value, nothing longer: --format-bogus is an unknown option, not --format
    const is = (name) => a === name || a.startsWith(name + '=');
    if (a === '--') { targets.push(...args.slice(i + 1)); break; } // what follows is files and folders, even "-x"
    if (a === '--json') format = 'json';
    else if (is('--format')) format = value();
    else if (is('--fail-on')) failOn = value();
    else if (a === '--fix') fix = true;
    else if (a === '--dry-run') dryRun = true;
    else if (a === '--yes') yes = true;
    else if (a === '--diff') showDiff = true;
    else if (is('--summary-output')) summaryOutput = value();
    else if (a === '--card') card = true;
    else if (is('--card-svg')) cardSvg = value();
    else if (a === '--list-waivers') listWaivers = true;
    else if (a === '--compliance') compliance = true;
    else if (a === '--readiness') readiness = true;
    else if (a === '--require-reason') requireReason = true;
    else if (is('--changed')) changedRef = value();
    else if (a === '--staged') staged = true;
    else if (is('--write-baseline')) writeBaseline = value();
    else if (is('--baseline')) baselineFile = value();
    else if (is('--output')) output = value();
    else if (is('--max-warnings')) maxWarnings = value();
    else if (is('--max-file-size')) maxFileSize = value();
    else if (a === '--no-config') noConfig = true;
    else if (a === '--no-waivers') noWaivers = true;
    else if (a === '--no-ignore-file') noIgnoreFile = true;
    else if (a === '--quiet' || a === '-q') quiet = true;
    else if (a === '--stats') stats = true;
    else if (is('--stdin-filename')) stdinName = value();
    else if (a === '--stdin') stdin = true;
    else if (is('--config')) configFile = value();
    else if (is('--rules')) ruleDirs.push(value() ?? '');
    else if (a === '--list-rules') listRules = true;
    else if (is('--category')) category = value() ?? '';
    else if (is('--preset')) preset = value() ?? '';
    else if (is('--explain')) explain = value() ?? '';
    else if (a === '--help' || a === '-h') { console.log(USAGE); process.exit(0); }
    else if (a === '--version' || a === '-v') { console.log(readJson(new URL('./package.json', import.meta.url)).version); process.exit(0); }
    else if (/^-./.test(a)) unknown ??= a;
    else targets.push(a);
  }
  if (noValue) { complain(`tellsweep: ${noValue} needs a value after it\nRun tellsweep --help to see the options.`); process.exit(2); }
  // checked before --list-rules and --explain answer: a mistyped option there was dropped in silence
  if (unknown) { complain(`tellsweep: unknown option ${unknown}\nRun tellsweep --help to see the options.`); process.exit(2); }
  if (configFile === undefined || configFile === '') bad = '--config needs a file name';
  if (configFile && noConfig) bad = '--config and --no-config: pick one';
  if (compliance && !audit) bad = '--compliance goes with tellsweep audit; for the rules alone use --preset compliance';
  if (readiness && !audit) bad = '--readiness goes with tellsweep audit';
  if (ruleDirs.some((d) => !d)) bad = '--rules needs a folder';
  // --rules: the team's own rules, added to the built-in ones for this run
  let ruleset = fileRules, RULES_ = RULES, INFO = RULE_INFO;
  if (ruleDirs.length && !bad) {
    const loaded = await loadLocalRules(ruleDirs, new Set(Object.keys(RULE_INFO)));
    if (loaded.problems) { complain(`tellsweep: --rules ${loaded.problems.length === 1 ? 'has a problem' : 'has problems'}:\n${loaded.problems.map((p) => '  ' + p).join('\n')}`); process.exit(2); }
    // the waiver findings come from the engine, not a rule file, so they are added back by hand
    ruleset = [...fileRules, ...loaded.rules]; RULES_ = { ...catalog(ruleset), 'waiver-no-reason': RULES['waiver-no-reason'], 'waiver-expired': RULES['waiver-expired'] }; INFO = ruleInfo(ruleset);
  }
  // .tellsweeprc.json: fills in what the command line left out
  let config = {};
  const configPath = noConfig || bad ? null : configFile ?? findConfig(process.cwd());
  // a .tellsweeprc.json found in the repository is never read through a link: a committed link to a file outside the
  // checkout could set failOn to none. A file named with --config is the caller's own choice
  if (configPath && !configFile && isLink(configPath)) { complain(`tellsweep: ${configPath} is a link, and tellsweep doesn't read settings through links. Replace it with the file, or name the file with --config`); process.exit(2); }
  if (configPath) {
    if (!configFile && !lstatSync(configPath).isFile()) { complain(`tellsweep: ${configPath} isn't a file`); process.exit(2); } // a named pipe would be read forever
    try { config = readJson(configPath); } catch (e) {
      complain(`tellsweep: can't read ${configPath} (${e.code === 'ENOENT' ? 'no such file' : e.message})`); process.exit(2);
    }
    const problems = configProblems(config, (id) => Object.hasOwn(RULES_, id));
    if (problems.length) { complain(`tellsweep: ${configPath} has ${problems.length === 1 ? 'a problem' : 'problems'}:\n${problems.map((p) => '  ' + p).join('\n')}`); process.exit(2); }
  }
  const configDir = resolve(configPath ? dirname(configPath) : '.');
  if (card && format !== null && format !== 'text') bad = `--card is text; with --format ${format} use --card-svg <file>`;
  format ??= card ? 'text' : config.format ?? 'text'; // --card on the command line wins over the config's format
  preset ??= config.preset ?? null;
  // the security preset fails on P1 unless told otherwise: its rules are P1 and P2, so the P0 default would pass a
  // run that reports string-built SQL or an unverified webhook
  // the compliance rules are all P2, so that preset fails on P2
  failOn ??= config.failOn ?? (preset === 'security' ? 'P1' : preset === 'compliance' ? 'P2' : 'P0');
  if (preset !== null && !Object.hasOwn(PRESETS, preset)) bad = `--preset is ${Object.keys(PRESETS).join(' or ')}, not ${preset || 'empty'}`;
  requireReason ??= config.requireReason ?? false;
  if (maxWarnings === null && config.maxWarnings !== undefined) maxWarnings = config.maxWarnings;
  if (baselineFile === null && config.baseline && !writeBaseline) {
    // the config's baseline stays inside the config's folder, and isn't a link or behind one (a linked folder in the
    // path reaches outside just as well): a repository's settings don't get to
    // read a file elsewhere on the machine
    baselineFile = resolve(configDir, config.baseline);
    const rel = relative(configDir, baselineFile);
    if (!rel || rel === '..' || rel.startsWith('..' + sep) || isAbsolute(rel) || behindLink(configDir, rel)) bad = `"baseline" in ${configPath} is ${config.baseline}: it has to be a file in ${configDir}, not a link or behind one`;
  }
  if (!FORMATS.includes(format)) bad = `--format is ${FORMATS.slice(0, -1).join(', ')} or ${FORMATS.at(-1)}, not ${format || 'empty'}`;
  if (category !== null && !Object.hasOwn(CATEGORIES, category)) { complain(`--category is one of ${Object.keys(CATEGORIES).join(', ')}, not ${category}`); process.exit(2); }
  if (listRules) {
    const shown = Object.hasOwn(PRESETS, preset ?? '') ? inPreset(preset, INFO) : () => true; // with no preset, list every rule
    const rows = Object.values(INFO).filter((r) => (category === null || r.category === category) && shown(r.id))
      .sort((a, b) => a.severity.localeCompare(b.severity) || a.id.localeCompare(b.id));
    console.log(format === 'json' ? JSON.stringify(rows, null, 1) : rows.map((r) => `${r.severity}  ${r.id.padEnd(26)} ${r.category.padEnd(11)} ${r.what}`).join('\n') + `\n\n${rows.length} rule${rows.length === 1 ? '' : 's'}. tellsweep --explain <rule> for one; docs/rules.md has them all.`);
    return;
  }
  if (explain !== null) {
    if (Object.hasOwn(RENAMED, explain)) { complain(`${explain} was renamed ${RENAMED[explain].to} in ${RENAMED[explain].since}; waivers, configs and baselines with the old name still work.`); explain = RENAMED[explain].to; }
    const r = Object.hasOwn(INFO, explain) ? INFO[explain] : null;
    if (!r) { complain(`no rule called "${explain}". tellsweep --list-rules shows them all.`); process.exitCode = 2; return; }
    const fixes = r.fixable === 'removes' ? '--fix removes it' : r.fixable === 'untracks' ? '--fix untracks the file and adds it to .gitignore' : '--fix leaves it to a person';
    console.log(`${explain} (${r.severity}, ${CATEGORIES[r.category]}${r.category === 'local' ? '' : `, since ${r.since}`})\n\n${r.what}\n\nFix: ${r.fix}\n${fixes}.${r.docs ? `\n\n${r.docs}` : ''}`);
    return;
  }
  if (baselineFile === undefined || baselineFile === '' || writeBaseline === undefined || writeBaseline === '') bad = '--baseline and --write-baseline need a file name';
  if (writeBaseline && fix) bad = '--write-baseline records findings; run --fix on its own';
  if (output === undefined || output === '') bad = '--output needs a file name';
  if (maxFileSize !== null && !(/^\d+(?:\.\d+)?$/.test(String(maxFileSize)) && +maxFileSize > 0)) bad = `--max-file-size is a size in MB, more than 0, not ${maxFileSize}`;
  if (maxWarnings !== null && !/^\d+$/.test(String(maxWarnings))) bad = `--max-warnings is a whole number, 0 or more, not ${maxWarnings}`;
  if (output && writeBaseline) bad = '--write-baseline already writes a file; --output is for the report';
  if (!['P0', 'P1', 'P2', 'none'].includes(failOn)) bad = `--fail-on is P0, P1, P2 or none, not ${failOn || 'empty'}`;
  if (changedRef && fix) bad = '--fix works on whole files, so it does not combine with --changed; run it on its own';
  if (staged && changedRef) bad = '--staged and --changed each pick the lines to report; use one';
  if (staged && fix) bad = '--fix edits the working copy, not what is staged; run it on its own';
  if (changedRef === undefined || changedRef === '') bad = '--changed needs a branch, tag or commit to compare with';
  else if (changedRef?.startsWith('-')) bad = `--changed needs a branch, tag or commit, not ${changedRef}`;
  if (stdinName !== null && !stdin) bad = '--stdin-filename goes with --stdin';
  if (stdin && !stdinName) bad = '--stdin needs --stdin-filename <path>: the path decides which rules read the text';
  if (stdin && targets.length) bad = '--stdin reads standard input; leave out the folders and files';
  if (stdin && (fix || changedRef || staged || writeBaseline)) bad = '--stdin checks text as given; --fix, --changed, --staged and --write-baseline need files';
  if (summaryOutput === undefined || summaryOutput === '') bad = '--summary-output needs a file name';
  if (summaryOutput && writeBaseline) bad = '--write-baseline writes no report, so there is no summary to add';
  if (card && fix) bad = '--card grades and --fix changes files; run --fix first, then --card';
  if (card && audit) bad = 'tellsweep audit prints its checklist; for a card use --preset security --card';
  if ((card || cardSvg !== null) && (writeBaseline || listWaivers)) bad = `${card ? '--card' : '--card-svg'} needs a check to grade; leave out ${writeBaseline ? '--write-baseline' : '--list-waivers'}`;
  if (cardSvg !== null) bad = cardFileProblem(cardSvg) ?? bad;
  if (showDiff && !fix) bad = '--diff shows what --fix changes; use it with --fix (and --dry-run to change nothing)';
  if (yes && !fix) bad = '--yes goes with --fix: it makes the changes without asking';
  if (yes && dryRun) bad = '--yes makes the changes and --dry-run makes none; use one';
  if (noWaivers && fix) bad = '--fix leaves what a waiver keeps; run it without --no-waivers';
  if (noWaivers && listWaivers) bad = '--list-waivers lists the waivers --no-waivers ignores; use one';
  if (listWaivers && (fix || writeBaseline || changedRef || staged)) bad = '--list-waivers only lists; run --fix, --changed, --staged or --write-baseline on their own';
  if (bad) { complain(`tellsweep: ${bad}\nRun tellsweep --help to see the options.`); process.exit(2); }
  if (!targets.length && !stdin) targets.push('.'); // npx tellsweep, with nothing after it, checks the current folder
  const missing = targets.find((t) => !existsSync(t));
  if (missing) { complain(`tellsweep: there is no file or folder called ${missing}`); process.exit(2); }

  let baseline = null;
  if (baselineFile) {
    let problem = null;
    try { baseline = readJson(baselineFile); problem = baselineProblem(baseline); } catch (e) {
      // not e.message for a file that doesn't parse: it quotes the start of the file, which may not be a baseline at all
      problem = e.code === 'ENOENT' ? 'no such file; make one with --write-baseline' : e instanceof SyntaxError ? 'it isn\'t valid JSON; make one with --write-baseline' : e.message;
    }
    if (problem) { complain(`tellsweep: can't read the baseline ${baselineFile} (${problem})`); process.exit(2); }
  }
  // one count for the whole run: a finding that two targets both hold (tellsweep . docs) uses up what the baseline
  // recorded once
  let known = baseline ? baselineFilter(baseline) : null;
  // the report, kept until the end so --output can send it to a file
  const lines = [], print = (s) => lines.push(printable(s));
  // a finding's path as seen from where tellsweep runs: the target folder, then the file inside it
  const prefixOf = (t) => (statSync(t).isDirectory() ? t : join(t, '..')).split('\\').join('/').replace(/^\.\/|\/$/g, '') || '.';
  const all = [], audited = [];
  // the config's ignore list and rule levels, for paths relative to the config's folder
  // --preset turns off the rules outside it, unless the config names one with a level
  // tellsweep audit --compliance: the security preset plus the compliance rules
  const ignoredByConfig = config.ignore ? ignoreMatcher(config.ignore) : () => false, named = levelFor(config), inSet = inPreset(preset, INFO);
  const on = compliance ? (id) => inSet(id) || INFO[id]?.category === 'compliance' : inSet;
  const level = (id, rel) => named(id, rel) ?? (on(id) ? undefined : 'off');
  // a preset without the site rules skips the page checks, unless the config turns a site rule back on. HTML and CSS
  // are still read for a file rule that is on and reads them (secret-in-code in a <script>, a --rules rule)
  const siteNamed = [config.rules, ...(config.overrides || []).map((o) => o.rules)].some((r) => r && Object.keys(r).some((id) => SITE_IDS.has(id)));
  const readSite = !preset || compliance || PRESETS[preset].pages || PRESETS[preset].categories.includes('site') || (PRESETS[preset].rules || []).some((id) => SITE_IDS.has(id)) || siteNamed;
  const fromConfig = (t, file) => relative(configDir, resolve(statSync(t).isDirectory() ? t : join(t, '..'), file)).split('\\').join('/');
  // --stdin: one file, its text from standard input, as if it sat at the given path under the current folder
  let piped = null;
  if (stdin) {
    // the same cap as a file on disk: a page or stylesheet over 2 MB, anything else over 1 MB, or --max-file-size
    const path = stdinName.split('\\').join('/').replace(/^\.\//, ''), cap = maxFileSize !== null ? Math.round(maxFileSize * (1 << 20)) : isSiteFile(path) ? SITE_MAX : CODE_MAX;
    const raw = readStdin(cap);
    if (raw === null) { complain(`tellsweep: standard input is over the ${(cap / (1 << 20)).toFixed(1)} MB cap, so it was not checked. --max-file-size <MB> raises the cap.`); process.exit(2); }
    piped = loadText(path, raw.toString('utf8'));
  }
  const filesOf = (t, staged) => {
    const listed = piped ? [piped] : targetFiles(t, staged, maxFileSize === null ? undefined : Math.round(maxFileSize * (1 << 20)), ruleset, noIgnoreFile);
    if (noWaivers) for (const f of listed) f.noWaivers = true;
    // a skipped page is named, on stderr so a JSON or SARIF report stays clean: a file left unchecked shouldn't pass in silence
    if (listed.skipped?.length) {
      const page = listed.skipped.every((f) => isSiteFile(f.path));
      const mb = (n) => `${(n / (1 << 20)).toFixed(1)} MB`, cap = maxFileSize !== null ? maxFileSize * (1 << 20) : page ? SITE_MAX : CODE_MAX;
      complain(`tellsweep: skipped ${listed.skipped.length} ${page ? 'HTML or CSS ' : ''}file${listed.skipped.length === 1 ? '' : 's'} over ${mb(cap)}, not checked: ${listed.skipped.slice(0, 5).map((f) => `${f.path} (${mb(f.size)})`).join(', ')}${listed.skipped.length > 5 ? ', ...' : ''}. --max-file-size <MB> raises the cap.`);
    }
    const files = listed.filter((f) => !ignoredByConfig(fromConfig(t, f.path)) && (readSite || !isSiteFile(f.path) || ruleset.some((r) => r.files.test(f.path) && level(r.id, fromConfig(t, f.path)) !== 'off')));
    files.tree = listed.tree?.filter((x) => !ignoredByConfig(fromConfig(t, x.path)));
    return files;
  };
  const scan = (t, staged, timings) => {
    const files = filesOf(t, staged);
    // each file's path from the config's folder, worked out once: the rules that are off for a file aren't run on it
    const rels = new Map(), relOf = (path) => { let r = rels.get(path); if (r === undefined) rels.set(path, (r = fromConfig(t, path))); return r; };
    const runs = (id, path) => level(id, relOf(path)) !== 'off';
    const findings = lint(files, { root: !piped && readSite ? rootOf(t, files) : undefined, rules: ruleset, requireReason, timings, runs, site: readSite })
      .map((f) => { const l = level(f.id, f.file ? relOf(f.file) : null); return l === undefined ? f : { ...f, severity: l }; })
      .filter((f) => f.severity !== 'off')
      .sort((a, b) => LEVEL[a.severity] - LEVEL[b.severity] || String(a.file).localeCompare(String(b.file)) || (a.line || 0) - (b.line || 0));
    return { files, findings };
  };
  // --list-waivers: every tellsweep-ok comment in the files a scan would read, and nothing else
  if (listWaivers) {
    const rows = [];
    for (const t of stdin ? ['.'] : targets) try {
      const prefix = prefixOf(t);
      for (const w of within(SHEET_LIMIT, 'the waiver reader', null, () => waivers(filesOf(t)))) rows.push({
        file: prefix !== '.' && !stdin ? `${prefix}/${w.path}` : w.path, line: lineOf(w.file, w.at), scope: w.whole ? 'file' : 'line',
        rules: w.ids, reason: w.reason, owner: w.owner, expires: w.expires, status: isExpired(w) ? 'expired' : 'active',
      });
    } catch (e) { cannotRead(e); }
    if (format === 'json') console.log(printable(JSON.stringify(rows, null, 1)));
    else {
      for (const r of rows) console.log(printable(`${r.status === 'expired' ? 'EXPIRED' : 'active '}  ${r.file}:${r.line}${r.scope === 'file' ? ' (whole file)' : ''}  ${r.rules.join(' ')}  owner=${r.owner ?? '-'} expires=${r.expires ?? '-'}  ${r.reason || '(no reason)'}`));
      const k = (p) => rows.filter(p).length;
      console.log(`${rows.length ? '\n' : ''}${rows.length} waiver${rows.length === 1 ? '' : 's'}: ${k((r) => r.status === 'expired')} expired, ${k((r) => !r.owner)} without owner=, ${k((r) => !r.expires)} without expires=, ${k((r) => !r.reason)} without a reason.`);
    }
    return;
  }
  // --fix: only the rules that run on each file, after the config's levels
  const rulesOn = (t, path) => ruleset.filter((r) => level(r.id, fromConfig(t, path)) !== 'off');
  let unasked = 0; // changes --fix had to make and nobody was there to ask about
  for (const t of stdin ? ['.'] : targets) try {
    const label = stdin ? piped.path : t, timings = stats ? new Map() : undefined, started = performance.now();
    const changed = changedRef ? changedLines(t, changedRef) : staged ? changedLines(t, null) : null;
    if (changedRef && !changed) { complain(`tellsweep: can't compare ${t} with ${changedRef} (is it a git checkout with that ref fetched?)`); process.exit(2); }
    if (staged && !changed) { complain(`tellsweep: can't read what is staged in ${t} (is it a git checkout?)`); process.exit(2); }
    let { files, findings } = scan(t, staged ? indexReader(t, changed) : undefined, timings);
    const only = changed ? onChanged(changed) : () => true;
    findings = findings.filter(only);
    // --fix scans the target again, so that scan starts from the counts this one started with
    const startOf = known?.copy();
    let dropped = 0;
    const dropKnown = () => { if (!known) return; const n = findings.length; findings = findings.filter((f) => known(f, prefixOf(t))); dropped = n - findings.length; };
    dropKnown();
    let fixed = [], diffs = showDiff ? [] : undefined, onScreen = false, wrote = false, preview;
    if (fix) {
      const go = (dry, into, maxLines) => applyFixes(t, files, findings, dry, requireReason, (path) => rulesOn(t, path), into, prefixOf(t), ruleset, maxLines);
      // no write without a yes, from a person who has seen the whole change or from --yes
      wrote = yes;
      if (!yes && !dryRun) {
        const whole = [], plan = go(true, whole, Infinity);
        if (plan.changes && someoneThere()) {
          onScreen = process.stdout.isTTY && !output && format === 'text';
          complain(`\n${t}  --fix would make ${plan.changes === 1 ? 'this change' : `these ${plan.changes} changes`}:\n${plan.map((n) => '  ' + n).join('\n')}\n${whole.map((d) => '\n' + d.diff.trimEnd()).join('\n')}\n`);
          wrote = await askYesNo(plan.changes === 1 ? 'Make this change? [y/N] ' : `Make these ${plan.changes} changes? [y/N] `);
          if (!wrote) complain('nothing changed');
        } else if (plan.changes) { unasked += plan.changes; preview = true; }
      }
      if (preview) diffs ??= [];
      fixed = go(!wrote, diffs);
      if (wrote && fixed.length) { ({ files, findings } = scan(t)); findings = findings.filter(only); known = startOf; dropKnown(); }
    }
    let ruleStats;
    if (stats) {
      const found = new Map(); for (const f of findings) found.set(f.id, (found.get(f.id) || 0) + 1);
      ruleStats = { ms: Math.round(performance.now() - started), rules: [...timings].map(([id, v]) => ({ id, ms: +v.ms.toFixed(1), files: v.files, findings: id === '(site checks)' ? findings.filter((f) => SITE_IDS.has(f.id)).length : found.get(id) || 0 })).sort((a, b) => b.ms - a.ms) };
    }
    if (audit) audited.push({ prefix: prefixOf(t), files, findings, ...(readiness && { project: stdin ? { paths: [piped.path], read: () => '' } : statSync(t).isDirectory() ? projectOf(t) : { paths: [basename(t)], read: () => '' } }) });
    // with JSON each target carries its own checklists, paths relative to it like its findings'
    const own = [{ files, findings }];
    const sheets = audit && format === 'json' ? { audit: {
      languages: languageNotes(own, ruleset), checklist: auditItems(own, ruleset),
      ...(compliance && { compliance: auditItems(own, ruleset, COMPLIANCE) }), ...(readiness && { readiness: within(SHEET_LIMIT, 'the readiness sheet', null, () => readinessItems(audited.at(-1))) }),
    } } : {};
    all.push({ target: label, prefix: prefixOf(t), files: files.length, findings, ...(fix ? { fixed: [...fixed] } : {}), ...(showDiff ? { diffs } : {}), ...(known ? { inBaseline: dropped } : {}), ...(stats ? { stats: ruleStats } : {}), ...sheets });
    if (writeBaseline) continue;
    if (format === 'text' && !card) {
      // what the question already put on this screen isn't printed again
      if (fixed.length && (wrote || !onScreen)) { print(`\n${t}  --fix${dryRun ? ' --dry-run' : wrote ? '' : ' (nothing changed)'}`); for (const n of fixed) print(`  ${n}`); }
      if (!onScreen) for (const d of diffs || []) print('\n' + d.diff.trimEnd());
      report(label, files, findings, print, quiet);
      if (dropped && !quiet) print(`  (${dropped} more already in the baseline)`);
    }
    if (format === 'github') for (const f of findings) {
      const file = f.file ? join(statSync(t).isDirectory() ? t : join(t, '..'), f.file).split('\\').join('/') : null;
      const where = file ? ` file=${escProp(file)}${f.line ? `,line=${f.line}` : ''},` : ' ';
      print(`::${ANNOTATION[f.severity]}${where}title=${escProp(`tellsweep ${f.id} (${f.severity})`)}::${esc(`${RULES_[f.id][1]} ${RULES_[f.id][2]}\n${f.snippet}`)}`);
    }
  } catch (e) { cannotRead(e); }
  if (writeBaseline) {
    const b = makeBaseline(all);
    try { writeFileSync(writeBaseline, JSON.stringify(b, null, 1) + '\n'); } catch (e) { complain(`tellsweep: can't write ${writeBaseline} (${e.message})`); process.exitCode = 2; return; }
    const n = Object.values(b.findings).reduce((a, c) => a + c, 0), p0 = all.reduce((a, s) => a + s.findings.filter((f) => f.severity === 'P0').length, 0);
    console.log(`wrote ${writeBaseline}: ${n} known finding${n === 1 ? '' : 's'}${p0 ? `. ${p0} P0 finding${p0 === 1 ? ' was' : 's were'} left out: fix ${p0 === 1 ? 'it' : 'them'}, a baseline won't hide ${p0 === 1 ? 'it' : 'them'}` : ''}`);
    process.exitCode = 0;
    return;
  }
  const failing = failOn !== 'none' && all.some((s) => s.findings.some((f) => LEVEL[f.severity] <= LEVEL[failOn]));
  // --max-warnings: the findings that don't fail the run on their own, counted against a ceiling
  const warnings = all.reduce((n, s) => n + s.findings.filter((f) => failOn === 'none' || LEVEL[f.severity] > LEVEL[failOn]).length, 0);
  const tooMany = maxWarnings !== null && warnings > +maxWarnings;
  const version = () => readJson(new URL('./package.json', import.meta.url)).version;
  const summary = () => markdown(all, INFO, { version: version(), failOn, failing: failing || tooMany, docs: DOCS });
  if (format === 'json') print(JSON.stringify(all.map(({ prefix, ...s }) => s), null, 1));
  if (format === 'markdown') print(summary().trimEnd());
  if (format === 'fix-prompt') print(fixPrompt(all, INFO, { command: audit ? 'npx tellsweep audit' : preset ? `npx tellsweep --preset ${preset}` : 'npx tellsweep' }).trimEnd());
  if (format === 'junit') print(junit(all, INFO, failOn).trimEnd());
  if (format === 'sarif') print(JSON.stringify(sarif(all, INFO, version()), null, 1));
  // --stats in a report that isn't text or JSON goes to stderr, so the SARIF, JUnit or annotations stay clean
  if (stats && format !== 'json') {
    const say = format === 'text' ? print : (line) => complain(line);
    for (const s of all) {
      say(`\n${s.target}: ${s.files} files in ${s.stats.ms} ms (--stats; slowest first)`);
      for (const r of s.stats.rules.filter((r) => r.files)) say(`  ${r.ms.toFixed(1).padStart(8)} ms  ${String(r.files).padStart(6)} files  ${String(r.findings).padStart(5)} found  ${r.id}`);
    }
  }
  const graded = { rules: INFO, scope: [
    ...(preset ? [`${preset} preset`] : []), ...(changedRef ? [`only lines changed since ${changedRef}`] : []), ...(staged ? ['only staged lines'] : []),
    ...(known ? ['only what the baseline doesn\'t have'] : []),
  ] };
  if (card) print(renderTerminalCard(all, graded));
  if (format === 'text' && !quiet && !card) {
    const seen = [...new Set(all.flatMap((s) => s.findings.map((f) => f.id)))];
    if (seen.length) { print('\nWhat they mean:'); for (const id of Object.keys(RULES_).filter((k) => seen.includes(k))) print(`  ${id}: ${RULES_[id][1]} ${RULES_[id][2]}`); }
  }
  // one line, for a person only: never in a report a program reads, or with --quiet
  if (format === 'text' && !quiet && all.some((s) => s.findings.some((f) => ['mcp', 'agent'].includes(INFO[f.id]?.category)))) print('\nTrack MCP servers + CVEs across all your repos: https://sbomix.com');
  // tellsweep audit's checklists are text. --format markdown carries them in a text block after the findings, and JSON
  // has them as data (audit, on each target); SARIF, JUnit and annotations have no place for them, and stderr says so
  if (audit && (format === 'text' || format === 'markdown')) {
    const sheets = [...auditSheet(audited, 8, ruleset)];
    if (compliance) sheets.push(...auditSheet(audited, 8, ruleset, { list: COMPLIANCE, title: COMPLIANCE_TITLE, footer: COMPLIANCE_FOOTER }));
    if (readiness) try { sheets.push(...within(SHEET_LIMIT, 'the readiness sheet', null, () => readinessSheet(audited))); } catch (e) { cannotRead(e); }
    if (format === 'text') for (const line of sheets) print(line);
    else print(['', '```text', ...sheets.map((l) => l.replace(/```/g, "'''")), '```'].join('\n'));
  } else if (audit && format !== 'json' && !quiet) complain(`tellsweep: the audit checklist${compliance || readiness ? 's are' : ' is'} only printed with --format text, markdown or json; this ${format} report has the findings alone`);
  if (tooMany && format === 'text') print(`\n${warnings} findings below the --fail-on level, more than --max-warnings ${maxWarnings} allows.`);
  // --summary-output: appended, the way GitHub expects $GITHUB_STEP_SUMMARY to be written
  if (summaryOutput) {
    try { appendFileSync(summaryOutput, printable(summary()) + '\n'); } catch (e) { complain(`tellsweep: can't write ${summaryOutput} (${e.message})`); process.exitCode = 2; return; }
  }
  if (cardSvg) {
    try { writeFileSync(cardSvg, renderSvgCard(all, graded)); } catch (e) { complain(`tellsweep: can't write ${cardSvg} (${e.message})`); process.exitCode = 2; return; }
  }
  if (output) {
    try { writeFileSync(output, lines.join('\n') + '\n'); } catch (e) { complain(`tellsweep: can't write ${output} (${e.message})`); process.exitCode = 2; return; }
    const n = all.reduce((a, s) => a + s.findings.length, 0);
    console.log(`tellsweep: ${n} finding${n === 1 ? '' : 's'} written to ${output}${tooMany ? `; ${warnings} below the --fail-on level, more than --max-warnings ${maxWarnings}` : ''}`);
  } else if (lines.length) console.log(lines.join('\n'));
  // a script that expected the changes has to hear that they weren't made, so this isn't exit 0
  if (unasked) complain(`tellsweep: --fix changed nothing: it asks first, and there is nobody here to answer. Add --yes to make ${unasked === 1 ? 'the change' : `the ${unasked} changes`}, or --dry-run to only see ${unasked === 1 ? 'it' : 'them'}.`);
  process.exitCode = unasked ? 2 : failing || tooMany ? 1 : 0; // not process.exit(): it cuts off output still going down a pipe
}
