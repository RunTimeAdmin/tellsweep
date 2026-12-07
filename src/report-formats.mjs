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
