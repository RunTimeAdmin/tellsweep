// Runs every check over a set of files: the HTML and CSS checks in site.mjs, then each rule in src/rules/.
import { SITE_RULES, SITE_SINCE, lintSite, lineOf, clip } from './site.mjs';
import fileRules from './rules/index.mjs';
import { maskSecrets } from './rules/secret-in-code.mjs';
import { lintClasses, isClassFile, classWeights } from './site-classes.mjs';
import { lintJsx, isJsxFile } from './site-jsx.mjs';
import { readSiteCode } from './site-root.mjs';
import { within, eachWithin, FILE_LIMIT } from './time-limit.mjs';
import { keeper as waiverKeeper, waivers, hasReason, isExpired, validDate, MIN_REASON_WORDS } from './waivers.mjs';

export const SEVERITIES = ['P0', 'P1', 'P2'];
// what a rule is about; docs/rules.md groups the rules this way, and --list-rules --category filters by it
export const CATEGORIES = {
  chat: 'Pasted from a chat',
  'tool-files': 'AI tool files and leftovers',
  secrets: 'Secrets',
  mcp: 'MCP server configs',
  agent: 'Agent settings and instruction files',
  code: 'Code',
  security: 'App security (off unless asked for: --preset security)',
  compliance: 'Compliance (off unless asked for: --preset compliance or tellsweep audit --compliance)',
  prose: 'Prose and Markdown',
  site: 'Sites (HTML and CSS)',
  waivers: 'Waivers',
  local: 'Your own rules (--rules)',
};
export const DOCS = 'https://github.com/RunTimeAdmin/tellsweep/blob/main/docs/rules.md';
const RANK = { P0: 0, P1: 1, P2: 2 };
// a file in a dot folder, or a dot file: only rules marked dotfiles read these, since tools keep their state there
const inDotFolder = (path) => path.split('/').some((part) => part.startsWith('.'));
export const isSiteFile = (path) => /\.(?:html?|css)$/i.test(path) && !/\.min\.css$/i.test(path);

/* what a rule file must hold; returns a list of problems, empty when the rule is well formed */
export function ruleProblems(rule, { local = false } = {}) {
  const p = [];
  if (!rule || typeof rule !== 'object') return ['not an object (export default { ... })'];
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(rule.id || '')) p.push(`id "${rule.id}" should be two or more lowercase words joined by hyphens`);
  if (!SEVERITIES.includes(rule.severity)) p.push(`severity should be P0, P1 or P2, not "${rule.severity}"`);
  for (const k of ['what', 'fix']) if (typeof rule[k] !== 'string' || !rule[k].trim()) p.push(`${k} should be a sentence`);
  if (!(rule.files instanceof RegExp)) p.push('files should be a regular expression matched against the file path');
  if (typeof rule.check !== 'function') p.push('check should be a function (file) => [{ at, snippet }]');
  if (rule.remove != null && typeof rule.remove !== 'function') p.push('remove, when given, should be a function');
  const own = Object.keys(CATEGORIES).filter((c) => !['site', 'waivers', 'local'].includes(c));
  if (!(own.includes(rule.category) || (local && rule.category === 'local'))) p.push(`category should be one of ${own.join(', ')}, not "${rule.category}"`);
  if (!local && !/^\d+\.\d+\.\d+$/.test(rule.since || '')) p.push(`since should be the release that first has the rule, such as '0.8.0', not "${rule.since}"`);
  return p;
}

/* id: [severity, what it is, what to do], for every check */
export function catalog(rules = fileRules) {
  const out = { ...SITE_RULES };
  for (const r of rules) out[r.id] = [r.severity, r.what, r.fix];
  return out;
}
export const RULES = catalog();
// the rules that run when nobody picks: all but the app security ones, which --preset security turns on
import { OPT_IN_CATEGORIES } from './presets.mjs';
export { OPT_IN_CATEGORIES };
export const defaultRules = fileRules.filter((r) => !OPT_IN_CATEGORIES.includes(r.category));

/* everything known about each rule, for --list-rules, SARIF and docs/rules.md:
   { id, severity, category, fixable ('removes', 'untracks' or false), since, what, fix, docs } */
export function ruleInfo(rules = fileRules) {
  const out = {};
  for (const [id, [severity, what, fix]] of Object.entries(SITE_RULES)) out[id] = { id, severity, category: 'site', fixable: false, since: SITE_SINCE[id] || '0.1.0', what, fix };
  for (const r of rules) out[r.id] = { id: r.id, severity: r.severity, category: r.category, fixable: r.remove ? 'removes' : r.untracks ? 'untracks' : false, since: r.since, what: r.what, fix: r.fix };
  out['waiver-no-reason'] = { id: 'waiver-no-reason', severity: 'P1', category: 'waivers', fixable: false, since: '0.2.0', what: WAIVER_NO_REASON[1], fix: WAIVER_NO_REASON[2] };
  out['waiver-expired'] = { id: 'waiver-expired', severity: 'P1', category: 'waivers', fixable: false, since: '0.23.0', what: WAIVER_EXPIRED[1], fix: WAIVER_EXPIRED[2] };
  for (const r of Object.values(out)) if (r.category !== 'local') r.docs = `${DOCS}#${r.id}`;
  return out;
}

/* with --require-reason: each waiver that names a rule but gives no reason, as a finding of its own */
export const WAIVER_NO_REASON = ['P1', 'A tellsweep-ok waiver with no reason; under --require-reason it keeps nothing.', `Say why after the rule names, in ${MIN_REASON_WORDS} words or more: tellsweep-ok emoji-log: the emoji are the brand.`];
RULES['waiver-no-reason'] = WAIVER_NO_REASON;
/* a waiver past its expires= date (or with one that isn't a date) keeps nothing, and says so */
export const WAIVER_EXPIRED = ['P1', 'A tellsweep-ok waiver past its expires= date; it keeps nothing now, so the finding it held is back.', 'Fix what the waiver was keeping, or decide again and move the date: tellsweep-ok <rule>: <why>; owner=<who> expires=YYYY-MM-DD.'];
RULES['waiver-expired'] = WAIVER_EXPIRED;
export const RULE_INFO = ruleInfo();
function bareWaivers(files, rules) {
  const known = (id) => SITE_RULES[id] || rules.some((r) => r.id === id);
  const out = waivers(files).filter((w) => !w.example && w.ids.some(known) && !hasReason(w)).map((w) => ({
    severity: 'P1', id: 'waiver-no-reason', file: w.path, line: lineOf(w.file, w.at), snippet: clip(w.file.text.slice(w.at).split('\n')[0]),
  }));
  // a file of tests about waivers can say so, with a reason: tellsweep-ok-file waiver-no-reason: <why>
  const isKept = waiverKeeper(files, (id) => id === 'waiver-no-reason', { lineOf, requireReason: true });
  return out.filter((x) => !isKept(x.file, x.id, x.line));
}

/* every waiver that names a rule but has lapsed, as a waiver-expired finding; reported with or without
   --require-reason, since the date was the waiver's own condition */
function expiredWaivers(files, rules) {
  const known = (id) => SITE_RULES[id] || rules.some((r) => r.id === id);
  const out = waivers(files).filter((w) => !w.example && w.ids.some(known) && isExpired(w)).map((w) => ({
    severity: 'P1', id: 'waiver-expired', file: w.path, line: lineOf(w.file, w.at),
    snippet: clip(`${validDate(w.expires) ? `expired ${w.expires}` : `expires=${w.expires} is not a date (YYYY-MM-DD)`}: ${w.file.text.slice(w.at).split('\n')[0]}`),
  }));
  const isKept = waiverKeeper(files, (id) => id === 'waiver-expired', { lineOf, requireReason: true });
  return out.filter((x) => !isKept(x.file, x.id, x.line));
}

/* The rules match line ends as \n. loadText (tellsweep.mjs) turns a CRLF file into that and back; a file that mixes
   the two keeps its text, so --fix writes it back as it was, and is read here with every CRLF as \n. One stray \n
   used to leave a \r at the end of the other lines, and "---\r" didn't open a skill's front matter. Line numbers
   stay the same. */
const oneLineEnd = (files) => (files.some((f) => f.text.includes('\r\n')) ? files.map((f) => (f.text.includes('\r\n') ? { ...f, text: f.text.replace(/\r\n/g, '\n') } : f)) : files);

/* findings from the one-file-at-a-time rules, with the same shape and tellsweep-ok handling as lintSite */
/* timings, when given, is a Map that gains each rule's milliseconds and the number of files it read (--stats) */
export function lintFiles(given, { rules = defaultRules, requireReason = false, timings, runs, limit = FILE_LIMIT } = {}) {
  const files = oneLineEnd(given);
  const out = [], ctx = { files }; // ctx: what a rule may need beyond its own file (package.json, other modules)
  for (const rule of rules) {
    const start = timings ? performance.now() : 0;
    const reads = files.filter((file) => rule.files.test(file.path) && (rule.dotfiles || !inDotFolder(file.path)) && (!runs || runs(rule.id, file.path)));
    // no file holds a rule up for more than the limit (src/time-limit.mjs)
    for (const found of eachWithin(limit, rule.id, reads, (file) => {
      const hits = [];
      for (const hit of rule.check(file, ctx) || []) {
        // a rule can rate one kind of hit below or above its own level (agent-permission-bypass)
        hits.push({ severity: SEVERITIES.includes(hit.severity) ? hit.severity : rule.severity, id: rule.id, file: file.path, line: hit.at != null ? lineOf(file, hit.at) : null, snippet: clip(maskSecrets(String(hit.snippet ?? ''))), ...(hit.untrack && { untrack: hit.untrack }) });
      }
      return hits;
    })) for (const x of found) out.push(x);
    if (timings) { const t = timings.get(rule.id) || { ms: 0, files: 0 }; t.ms += performance.now() - start; t.files += reads.length; timings.set(rule.id, t); }
  }
  const isKept = within(allOf(files, limit), 'the waiver reader', null, () => keeper(files, rules, requireReason));
  return out.filter((x) => !isKept(x.file, x.id, x.line));
}
/* the limit for a check that reads every file in one go: the time one file gets, and more as there is more to read */
const allOf = (files, limit) => limit * (1 + files.reduce((n, f) => n + f.text.length, 0) / (1 << 20));

/* tellsweep-ok comments (src/waivers.mjs): (path, rule id, line) => whether a finding there is kept on purpose */
function keeper(files, rules, requireReason = false) {
  const ids = new Set(rules.map((r) => r.id));
  return waiverKeeper(files, (id) => ids.has(id), { lineOf, requireReason });
}

/* --fix: the cleaned text of each file that a rule with remove() can clean, as [{ path, text, removed }].
   Rules only ever remove debris; a finding kept with tellsweep-ok is left alone. Nothing is written here. */
export function fixFiles(files, { rules = defaultRules, requireReason = false, limit = FILE_LIMIT } = {}) {
  const out = [];
  for (const file of files) {
    let text = file.text, removed = 0;
    for (const rule of rules) {
      if (!rule.remove || !rule.files.test(file.path) || (!rule.dotfiles && inDotFolder(file.path))) continue;
      const current = { path: file.path, text };
      const isKept = keeper([current], rules, requireReason); // on the text as earlier rules left it, so lines still line up
      const keep = (at) => isKept(file.path, rule.id, lineOf(current, at));
      const [r] = eachWithin(limit, rule.id, [current], () => rule.remove(current, keep));
      if (r && r.text !== text) { text = r.text; removed += r.count; }
    }
    if (text !== file.text) out.push({ path: file.path, text, removed });
  }
  return out;
}

/* every check over every file; site.mjs only sees HTML and CSS */
// HTML and CSS under a test or fixture folder is a canned page a test compares against (SwiftLint's
// Tests/.../CannedHTMLReporterOutput.html), not the project's website. Scanning that folder itself still checks it.
const TEST_SITE = /(?:^|\/)(?:[Tt]ests?|__tests__|[Ss]pecs?|[Ff]ixtures?|testdata|[\w.-]*Tests)\//;

/* runs, when given, is (rule id, path) => whether that rule is on for that file: a rule that is off isn't run at all
   (the security rules, off by default, were run on every file and their findings thrown away). site: false skips the
   Tailwind and JSX checks and the page checks, for a preset without the site rules; the file rules (secret-in-code,
   bidi-control-in-code, a --rules rule) still read HTML and CSS. */
export function lint(given, { root, rules = defaultRules, requireReason = false, timings, runs, site: siteOn = true, limit = FILE_LIMIT } = {}) {
  const files = oneLineEnd(given);
  const site = files.filter((f) => isSiteFile(f.path) && !TEST_SITE.test(f.path));
  const start = timings ? performance.now() : 0;
  // a website's code says what its markup alone cannot: a catch-all route, a sign-in form, a privacy link
  const siteLimit = (what, given, fn) => within(allOf(given, limit), what, null, fn);
  if (root?.website) siteLimit('the website checks', files, () => readSiteCode(root, files));
  const classed = files.filter((f) => isClassFile(f.path) || /\.html?$/i.test(f.path));
  // font-bold and friends set weights the CSS never names, so few-weights counts them too
  const siteFindings = siteOn && (site.length || root) ? siteLimit('the HTML and CSS checks', [...new Set([...site, ...classed])], () => lintSite(site, { root, requireReason, classWeights: classWeights(classed) })) : [];
  if (timings && site.length) { const t = timings.get('(site checks)') || { ms: 0, files: 0 }; t.ms += performance.now() - start; t.files += site.length; timings.set('(site checks)', t); }
  // Tailwind class lists in components and HTML (src/site-classes.mjs)
  const startClasses = timings ? performance.now() : 0;
  const classFindings = siteOn && classed.length ? siteLimit('the Tailwind class checks', classed, () => lintClasses(classed, { requireReason })) : [];
  // the copy and inline styles in React components (src/site-jsx.mjs)
  const jsx = siteOn ? files.filter((f) => isJsxFile(f.path)) : [];
  if (jsx.length) classFindings.push(...siteLimit('the React component checks', jsx, () => lintJsx(jsx, { requireReason })));
  if (timings && siteOn && classed.length) { const t = timings.get('(site checks)') || { ms: 0, files: 0 }; t.ms += performance.now() - startClasses; t.files += classed.filter((f) => isClassFile(f.path)).length; timings.set('(site checks)', t); }
  const all = [...siteFindings, ...classFindings, ...lintFiles(files, { rules, requireReason, timings, runs, limit })];
  siteLimit('the waiver reader', files, () => {
    if (requireReason) all.push(...bareWaivers(files, rules));
    all.push(...expiredWaivers(files, rules));
  });
  for (const f of all) if (f.snippet) f.snippet = maskSecrets(f.snippet); // the site checks quote markup and scripts too
  return all.sort((a, b) => RANK[a.severity] - RANK[b.severity] || String(a.file).localeCompare(String(b.file)) || (a.line || 0) - (b.line || 0));
}

export { SITE_RULES, lintSite, fileRules, isClassFile };

