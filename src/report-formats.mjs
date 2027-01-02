// What CI needs beyond the text report: SARIF for code-scanning dashboards, and a baseline so an old repository
// can adopt tellsweep and fail only on findings that are new. The baseline idea (fingerprints that ignore line
// numbers, fail on new) follows Slopscore by jman4162 (commit 8696326, MIT License); the code is new.
import { createHash } from 'node:crypto';
import { formerIds } from './renamed.mjs';

/* text a terminal or a CI log can show safely. A snippet, a file name or a waiver comes from the code being checked,
   and a raw escape sequence in it could clear the screen, hide a finding or write to the clipboard (OSC 52), and a
   bidi override could reorder the line. Each such character is written as \u001b and so on, which also reads back as
   the same character in JSON. Newlines and tabs stay. */
export const printable = (s) => String(s).replace(/[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, (c) => '\\u' + c.charCodeAt(0).toString(16).padStart(4, '0'));

/* what is wrong with a parsed baseline file, or null. A file that isn't one matches nothing, so the run would report
   every known finding as new without saying why */
export function baselineProblem(b) {
  if (!b || typeof b !== 'object' || Array.isArray(b) || b.tool !== 'tellsweep') return 'it isn\'t a tellsweep baseline; make one with --write-baseline';
  if (b.version !== 1) return `it is version ${JSON.stringify(b.version)}, and this tellsweep reads version 1`;
  const f = b.findings;
  if (!f || typeof f !== 'object' || Array.isArray(f) || !Object.values(f).every((n) => Number.isInteger(n) && n > 0)) return '"findings" should map each fingerprint to a count; make a new one with --write-baseline';
  return null;
}

const LEVEL = { P0: 'error', P1: 'warning', P2: 'note' };

/* a finding's identity without its line number, so moving code doesn't make it "new" */
export function fingerprint(f, prefix = '') {
  const where = f.file ? (prefix ? `${prefix}/${f.file}` : f.file) : prefix || '.';
  return createHash('sha256').update(`${f.id}\0${where}\0${String(f.snippet).replace(/\s+/g, ' ').trim()}`).digest('hex').slice(0, 20);
}

/* the baseline file for a set of scans ([{ prefix, findings }]): each fingerprint and how many times it occurs.
   P0 findings are never written: a live key or a chat reply in the README must not be waved through. */
export function makeBaseline(scans) {
  const counts = {};
  for (const { prefix, findings } of scans) for (const f of findings) {
    if (f.severity === 'P0') continue;
    const k = fingerprint(f, prefix);
    counts[k] = (counts[k] || 0) + 1;
  }
  return { tool: 'tellsweep', version: 1, note: 'Known findings, by fingerprint. Regenerate with --write-baseline.', findings: counts };
}

/* a filter that drops findings the baseline already knows, up to the count it recorded; P0 always stays. Its copy()
   is a filter with the same counts left, to go back to when a target is scanned again */
export function baselineFilter(baseline) {
  const left = { ...(baseline?.findings || {}) };
  const filter = (f, prefix) => {
    if (f.severity === 'P0') return true;
    // a baseline written before a rule was renamed holds the fingerprint under its old id
    for (const id of [f.id, ...formerIds(f.id)]) {
      const k = fingerprint(id === f.id ? f : { ...f, id }, prefix);
      if (left[k] > 0) { left[k]--; return false; }
    }
    return true;
  };
  filter.copy = () => baselineFilter({ findings: left });
  return filter;
}

/* a path as the URI SARIF asks for: a space, %, # or ? in a file name is percent-encoded, and so is a colon in the
   first folder's name, which would read as a scheme (a Windows drive letter stays) */
const uriOf = (path) => {
  const [first, ...rest] = encodeURI(path.toWellFormed()).replace(/[?#]/g, encodeURIComponent).split('/');
  return [/^[A-Za-z]:$/.test(first) ? first : first.replace(/:/g, '%3A'), ...rest].join('/');
};

/* SARIF 2.1.0 for a set of scans ([{ target, prefix, findings }]); uri is relative to where tellsweep ran */
export function sarif(scans, rules, version) {
  const ids = [...new Set(scans.flatMap((s) => s.findings.map((f) => f.id)))].sort();
  const index = new Map(ids.map((id, i) => [id, i]));
  const results = scans.flatMap(({ prefix, findings }) => findings.map((f) => {
    const path = f.file ? (prefix && prefix !== '.' ? `${prefix}/${f.file}` : f.file) : prefix || '.';
    return {
      ruleId: f.id,
      ruleIndex: index.get(f.id),
      level: LEVEL[f.severity],
      message: { text: `${f.snippet || rules[f.id]?.what || f.id}` },
      locations: [{ physicalLocation: { artifactLocation: { uri: uriOf(path) }, ...(f.line ? { region: { startLine: f.line } } : {}) } }],
      partialFingerprints: { 'tellsweep/v1': fingerprint(f, prefix) },
    };
  }));
  return {
    $schema: 'https://json.schemastore.org/sarif-2.1.0.json',
    version: '2.1.0',
    runs: [{
      tool: { driver: {
        name: 'tellsweep', version, informationUri: 'https://github.com/RunTimeAdmin/tellsweep',
        rules: ids.map((id) => {
          const r = rules[id] || { severity: 'P2', what: id, fix: '' };
          return {
            id, shortDescription: { text: r.what }, help: { text: r.fix }, ...(r.docs ? { helpUri: r.docs } : {}),
            defaultConfiguration: { level: LEVEL[r.severity] }, properties: { tags: ['tellsweep', r.severity, ...(r.category ? [r.category] : [])] },
          };
        }),
      } },
      results,
    }],
  };
}

/* text for an XML element or a quoted attribute: escaped, without the characters XML 1.0 has no way to write */
export const xml = (s) => String(s).toWellFormed().replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c])
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '');
const RANKED = { P0: 0, P1: 1, P2: 2 };

/* JUnit XML, for CI systems that show test results (GitLab, Jenkins, Azure Pipelines, CircleCI). Each file with
   findings is a test suite and each finding a test case. A finding at the fail-on level or worse is a failure;
   one below it passes, with the finding in its output, so the counts match whether the run failed. A scan with no
   findings is one passing case, so the report is never empty. */
export function junit(scans, rules, failOn = 'P0') {
  const fails = (f) => failOn !== 'none' && RANKED[f.severity] <= RANKED[failOn];
  const suites = [];
  for (const { target, prefix, findings } of scans) {
    const byFile = new Map();
    for (const f of findings) {
      const file = f.file ? (prefix && prefix !== '.' ? `${prefix}/${f.file}` : f.file) : prefix || target || '.';
      if (!byFile.has(file)) byFile.set(file, []);
      byFile.get(file).push(f);
    }
    if (!byFile.size) suites.push({ name: target || '.', cases: [`    <testcase classname="tellsweep" name="${xml(target || '.')}: no findings"/>`], failures: 0, tests: 1 });
    for (const [file, list] of byFile) {
      const cases = list.map((f) => {
        const name = `${f.id}${f.line ? ` (line ${f.line})` : ''}`;
        const r = rules[f.id] || {};
        const text = `${f.severity} ${f.id} in ${file}${f.line ? `:${f.line}` : ''}\n${f.snippet || ''}\n${r.what || ''} ${r.fix || ''}`.trim();
        const inner = fails(f)
          ? `<failure type="${f.severity}" message="${xml(`${f.severity} ${f.id}: ${f.snippet || r.what || ''}`.slice(0, 300))}">${xml(text)}</failure>`
          : `<system-out>${xml(text)}</system-out>`;
        return `    <testcase classname="${xml(file)}" name="${xml(name)}" file="${xml(file)}">${inner}</testcase>`;
      });
      suites.push({ name: file, cases, failures: list.filter(fails).length, tests: list.length });
    }
  }
  const tests = suites.reduce((n, s) => n + s.tests, 0), failures = suites.reduce((n, s) => n + s.failures, 0);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<testsuites name="tellsweep" tests="${tests}" failures="${failures}">`,
    ...suites.map((s) => `  <testsuite name="${xml(s.name)}" tests="${s.tests}" failures="${s.failures}" errors="0" skipped="0">\n${s.cases.join('\n')}\n  </testsuite>`),
    '</testsuites>',
  ].join('\n') + '\n';
}

/* Markdown text: escapes what Markdown or HTML would read, for tellsweep's own words (rule ids and texts).
   Anything taken from a scanned file (a snippet, a file name) goes in code() instead. */
const mdText = (s) => String(s).replace(/[\\`*_[\]|#~]/g, '\\$&').replace(/</g, '&lt;').replace(/>/g, '&gt;');
/* the longest run of backticks in a text, counted in a loop: Math.max(...runs) overflows the stack on a text with
   a few hundred thousand of them */
const longestRun = (t) => { let n = 0; for (const m of t.matchAll(/`+/g)) if (m[0].length > n) n = m[0].length; return n; };
/* a code span that holds any text as typed: a fence longer than its longest run of backticks, and a pipe escaped
   so it can't end a table cell. Markdown, links and HTML inside it stay plain text. */
export const code = (s, inTable = true) => {
  let t = String(s).replace(/[\r\n]+/g, ' ');
  if (!t) return '';
  // a pipe is escaped as \|, and the backslashes before it doubled: GitHub reads \\| as an escaped backslash and a
  // bare pipe, which would end the cell
  if (inTable) t = t.replace(/(\\*)\|/g, (m, b) => b + b + '\\|');
  const fence = '`'.repeat(longestRun(t) + 1);
  const pad = t.startsWith('`') || t.endsWith('`') ? ' ' : '';
  return `${fence}${pad}${t}${pad}${fence}`;
};
const NAMES = { P0: 'must fix', P1: 'should fix', P2: 'nice to fix' };

/* a Markdown summary of a run ([{ target, prefix, files, findings, fixed?, diffs?, inBaseline? }]), for a pull
   request's job summary ($GITHUB_STEP_SUMMARY), an issue or a release: the counts by level, a table of rules, the
   first `top` findings and anything --fix did. It holds no HTML, and every snippet and path sits in a code span, so
   a scanned file can't add links, images or markup to the page. */
export function markdown(scans, rules, { version, failOn = 'P0', failing = false, top = 20, docs } = {}) {
  const findings = scans.flatMap(({ prefix, findings }) => findings.map((f) => ({ ...f, where: f.file ? (prefix && prefix !== '.' ? `${prefix}/${f.file}` : f.file) : null })));
  const count = (s) => findings.filter((f) => f.severity === s).length;
  const files = new Set(findings.filter((f) => f.where).map((f) => f.where)).size;
  const n = findings.length, plural = (k, w) => `${k} ${w}${k === 1 ? '' : 's'}`;
  const out = [
    `## tellsweep: ${n ? plural(n, 'finding') : 'clean'}${failing ? ', check failed' : ''}`,
    '',
    `Checked ${scans.map((s) => code(s.target, false)).join(', ')} with tellsweep ${mdText(version)}. ` +
      (failOn === 'none' ? 'No level fails the check (`--fail-on none`).' : `A finding at ${failOn} or worse fails the check.`),
    '',
    '| Level | Findings |',
    '|---|---|',
    ...['P0', 'P1', 'P2'].map((s) => `| ${s} ${NAMES[s]} | ${count(s)} |`),
    `| Total | ${n}${files ? ` in ${plural(files, 'file')}` : ''} |`,
  ];
  const known = scans.reduce((a, s) => a + (s.inBaseline || 0), 0);
  if (scans.some((s) => s.inBaseline !== undefined)) out.push('', `New since the baseline: ${n}. Already in the baseline and left out: ${known}.`);
  if (n) {
    const byRule = new Map();
    for (const f of findings) byRule.set(f.id, (byRule.get(f.id) || 0) + 1);
    const RANK = { P0: 0, P1: 1, P2: 2 };
    const order = [...byRule].sort((a, b) => RANK[rules[a[0]]?.severity ?? 'P2'] - RANK[rules[b[0]]?.severity ?? 'P2'] || b[1] - a[1] || a[0].localeCompare(b[0]));
    out.push('', '### Rules', '', '| Rule | Level | Count | What it catches |', '|---|---|---|---|');
    for (const [id, k] of order) {
      const r = rules[id] || {}, sev = findings.find((f) => f.id === id).severity;
      out.push(`| ${r.docs ? `[${mdText(id)}](${r.docs})` : mdText(id)} | ${sev} | ${k} | ${mdText(r.what || '')} |`);
    }
    const shown = findings.slice(0, top);
    out.push('', `### Findings${n > shown.length ? ` (the first ${shown.length} of ${n})` : ''}`, '', '| Level | Where | Rule | Snippet |', '|---|---|---|---|');
    for (const f of shown) out.push(`| ${f.severity} | ${f.where ? code(f.where + (f.line ? `:${f.line}` : '')) : '(whole site)'} | ${mdText(f.id)} | ${code(f.snippet || '')} |`);
    if (n > shown.length) out.push('', `${n - shown.length} more not shown here. \`--format json\` or \`--format sarif\` has every finding.`);
  }
  for (const s of scans.filter((x) => x.fixed?.length)) {
    out.push('', `### --fix in ${code(s.target, false)}`, '', ...s.fixed.map((note) => `- ${code(note, false)}`));
    for (const d of s.diffs || []) {
      const fence = '`'.repeat(Math.max(3, longestRun(d.diff) + 1));
      out.push('', `${fence}diff`, d.diff.trimEnd(), fence);
    }
  }
  if (docs) out.push('', `What each rule means and how to fix it: [docs/rules.md](${docs}).`);
  return out.join('\n') + '\n';
}
