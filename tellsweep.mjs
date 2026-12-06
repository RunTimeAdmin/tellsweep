#!/usr/bin/env node
// tellsweep: finds the tells that a site, a repo or a document was made with AI, and the debris the tools leave behind.
//
//   node tellsweep.mjs <folder or file>... [--json]
//
// Exit code 1 when anything must be fixed (P0), 0 otherwise. The checks live in src/: site.mjs holds the HTML and
// CSS checks, src/rules/ holds the ones that read one file at a time. CONTRIBUTING.md says how to add one.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, basename } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { RULES, lint, lintSite, lintFiles, isSiteFile, fileRules } from './src/engine.mjs';

export { RULES, lint, lintSite, lintFiles };

/* the files git would commit under a folder (tracked, or new and not ignored); null when it is not a git checkout */
function gitFiles(dir) {
  const r = spawnSync('git', ['-C', dir, 'ls-files', '-co', '--exclude-standard', '-z'], { encoding: 'utf8', maxBuffer: 1 << 28 });
  return r.status === 0 ? new Set(r.stdout.split('\0').filter(Boolean)) : null;
}

/* the files a target holds that some check reads. HTML and CSS are read as before: everywhere but dot folders and
   node_modules. Other files go to the rules in src/rules/ that ask for them, minus what .gitignore leaves out and
   anything over 1 MB (generated); dot folders only for rules marked dotfiles, since that is where tools keep state. */
function targetFiles(target) {
  const isDir = statSync(target).isDirectory(), root = isDir ? target : join(target, '..');
  if (!isDir) return [{ path: basename(target), text: readFileSync(target, 'utf8') }];
  const committed = gitFiles(target), list = [];
  const walk = (dir, inDot) => {
    for (const name of readdirSync(dir)) {
      if (name === '.git' || name === 'node_modules') continue;
      const p = join(dir, name), rel = relative(root, p).split('\\').join('/'), dot = inDot || name.startsWith('.');
      const st = statSync(p);
      if (st.isDirectory()) { walk(p, dot); continue; }
      if (!dot && isSiteFile(rel)) { list.push({ path: rel, text: readFileSync(p, 'utf8') }); continue; }
      if (/\.min\.[cm]?js$/i.test(name) || (committed && !committed.has(rel))) continue;
      const rules = fileRules.filter((r) => r.files.test(rel) && (!dot || r.dotfiles));
      if (!rules.length) continue;
      const pathOnly = rules.every((r) => r.pathOnly);
      if (!pathOnly && st.size > 1 << 20) continue;
      list.push({ path: rel, text: pathOnly ? '' : readFileSync(p, 'utf8') });
    }
  };
  walk(target, false);
  return list;
}

/* what a folder target keeps at its root for crawlers; a single file has no root */
function siteRoot(target) {
  if (!statSync(target).isDirectory()) return undefined;
  const names = readdirSync(target);
  const robots = names.find((n) => n.toLowerCase() === 'robots.txt');
  return { robots: robots ? readFileSync(join(target, robots), 'utf8') : null, sitemap: names.some((n) => /^sitemap.*\.xml$/i.test(n)) };
}

function report(target, files, findings) {
  const nHtml = files.filter((f) => /\.html?$/i.test(f.path)).length, nCss = files.filter((f) => isSiteFile(f.path)).length - nHtml;
  const nOther = files.length - nHtml - nCss;
  console.log(`\n${target}  (${nHtml} HTML, ${nCss} CSS${nOther ? `, ${nOther} other` : ''})`);
  const shown = new Map();
  for (const f of findings) {
    const key = f.file + '|' + f.id, n = (shown.get(key) || 0) + 1; shown.set(key, n);
    if (n > 3) continue;
    const where = f.file ? `${f.file}${f.line ? ':' + f.line : ''}` : '(whole site)';
    console.log(`  ${f.severity}  ${f.id.padEnd(24)} ${where}  ${f.snippet}`);
    if (n === 3) { const rest = findings.filter((g) => g.file + '|' + g.id === key).length - 3; if (rest > 0) console.log(`      and ${rest} more ${f.id} in ${f.file}`); }
  }
  const count = (s) => findings.filter((f) => f.severity === s).length;
  console.log(findings.length ? `  ${findings.length} findings: ${count('P0')} must fix (P0), ${count('P1')} should fix (P1), ${count('P2')} nice to fix (P2)` : '  clean');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), json = args.includes('--json'), targets = args.filter((a) => a !== '--json');
  if (!targets.length) { console.log('node tellsweep.mjs <folder or file>... [--json]'); process.exit(2); }
  const all = [];
  for (const t of targets) {
    const files = targetFiles(t), findings = lint(files, { root: files.some((f) => /\.html?$/i.test(f.path)) ? siteRoot(t) : undefined });
    all.push({ target: t, files: files.length, findings });
    if (!json) report(t, files, findings);
  }
  if (json) console.log(JSON.stringify(all, null, 1));
  else {
    const seen = [...new Set(all.flatMap((s) => s.findings.map((f) => f.id)))];
    if (seen.length) { console.log('\nWhat they mean:'); for (const id of Object.keys(RULES).filter((k) => seen.includes(k))) console.log(`  ${id}: ${RULES[id][1]} ${RULES[id][2]}`); }
  }
  process.exitCode = all.some((s) => s.findings.some((f) => f.severity === 'P0')) ? 1 : 0; // not process.exit(): it cuts off output still going down a pipe
}
