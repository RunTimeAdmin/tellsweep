// Runs every check over a set of files: the HTML and CSS checks in site.mjs, then each rule in src/rules/.
import { SITE_RULES, lintSite, lineOf, clip } from './site.mjs';
import fileRules from './rules/index.mjs';

export const SEVERITIES = ['P0', 'P1', 'P2'];
const RANK = { P0: 0, P1: 1, P2: 2 };
// a file in a dot folder, or a dot file: only rules marked dotfiles read these, since tools keep their state there
const inDotFolder = (path) => path.split('/').some((part) => part.startsWith('.'));
export const isSiteFile = (path) => /\.(?:html?|css)$/i.test(path) && !/\.min\.css$/i.test(path);

/* what a rule file must hold; returns a list of problems, empty when the rule is well formed */
export function ruleProblems(rule) {
  const p = [];
  if (!rule || typeof rule !== 'object') return ['not an object (export default { ... })'];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(rule.id || '')) p.push(`id "${rule.id}" should be two or more lowercase words joined by hyphens`);
  if (!SEVERITIES.includes(rule.severity)) p.push(`severity should be P0, P1 or P2, not "${rule.severity}"`);
  for (const k of ['what', 'fix']) if (typeof rule[k] !== 'string' || !rule[k].trim()) p.push(`${k} should be a sentence`);
  if (!(rule.files instanceof RegExp)) p.push('files should be a regular expression matched against the file path');
  if (typeof rule.check !== 'function') p.push('check should be a function (file) => [{ at, snippet }]');
  if (rule.remove != null && typeof rule.remove !== 'function') p.push('remove, when given, should be a function');
  return p;
}

/* id: [severity, what it is, what to do], for every check */
export function catalog(rules = fileRules) {
  const out = { ...SITE_RULES };
  for (const r of rules) out[r.id] = [r.severity, r.what, r.fix];
  return out;
}
export const RULES = catalog();

/* findings from the one-file-at-a-time rules, with the same shape and tellsweep-ok handling as lintSite */
export function lintFiles(files, { rules = fileRules } = {}) {
  const out = [], ctx = { files }; // ctx: what a rule may need beyond its own file (package.json, other modules)
  for (const rule of rules) for (const file of files) {
    if (!rule.files.test(file.path) || (!rule.dotfiles && inDotFolder(file.path))) continue;
    for (const hit of rule.check(file, ctx) || []) {
      out.push({ severity: rule.severity, id: rule.id, file: file.path, line: hit.at != null ? lineOf(file, hit.at) : null, snippet: clip(hit.snippet ?? '') });
    }
  }
  const ids = new Set(rules.map((r) => r.id)), kept = new Set();
  for (const f of files) for (const m of f.text.matchAll(/(?:tellsweep|deslop)-ok(-file)?((?:[\s,]+[a-z0-9]+(?:-[a-z0-9]+)+)+)/g)) {
    const line = m[1] ? '*' : lineOf(f, m.index); // tellsweep-ok-file passes the rules it names in the whole file
    for (const id of m[2].split(/[\s,]+/).filter((x) => ids.has(x))) kept.add(`${f.path}|${id}|${line}`).add(`${f.path}|${id}|${line + 1}`);
  }
  return out.filter((x) => !kept.has(`${x.file}|${x.id}|${x.line}`) && !kept.has(`${x.file}|${x.id}|*`));
}

/* every check over every file; site.mjs only sees HTML and CSS */
export function lint(files, { root, rules = fileRules } = {}) {
  const site = files.filter((f) => isSiteFile(f.path));
  const all = [...(site.length ? lintSite(site, { root }) : []), ...lintFiles(files, { rules })];
  return all.sort((a, b) => RANK[a.severity] - RANK[b.severity] || String(a.file).localeCompare(String(b.file)) || (a.line || 0) - (b.line || 0));
}

export { SITE_RULES, lintSite, fileRules };
