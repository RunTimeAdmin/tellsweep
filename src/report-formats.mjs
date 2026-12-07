// What CI needs beyond the text report: SARIF for code-scanning dashboards, and a baseline so an old repository
// can adopt tellsweep and fail only on findings that are new. The baseline idea (fingerprints that ignore line
// numbers, fail on new) follows Slopscore by jman4162 (commit 8696326, MIT License); the code is new.
import { createHash } from 'node:crypto';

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

/* a filter that drops findings the baseline already knows, up to the count it recorded; P0 always stays */
export function baselineFilter(baseline) {
  const left = { ...(baseline?.findings || {}) };
  return (f, prefix) => {
    if (f.severity === 'P0') return true;
    const k = fingerprint(f, prefix);
    if (left[k] > 0) { left[k]--; return false; }
    return true;
  };
}

/* SARIF 2.1.0 for a set of scans ([{ target, prefix, findings }]); uri is relative to where tellsweep ran */
export function sarif(scans, rules, version) {
  const ids = [...new Set(scans.flatMap((s) => s.findings.map((f) => f.id)))].sort();
  const index = new Map(ids.map((id, i) => [id, i]));
  const results = scans.flatMap(({ prefix, findings }) => findings.map((f) => {
    const uri = f.file ? (prefix && prefix !== '.' ? `${prefix}/${f.file}` : f.file) : prefix || '.';
    return {
      ruleId: f.id,
      ruleIndex: index.get(f.id),
      level: LEVEL[f.severity],
      message: { text: `${f.snippet || rules[f.id]?.what || f.id}` },
      locations: [{ physicalLocation: { artifactLocation: { uri }, ...(f.line ? { region: { startLine: f.line } } : {}) } }],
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

const xml = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c])
  .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '');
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
