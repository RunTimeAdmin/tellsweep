// tellsweep-ok-file fake-latency: the header quotes the comments the rule looks for, as examples
// A made-up delay standing in for a backend: "// Simulate API call" over
// await new Promise((r) => setTimeout(r, 1000)), or "# simulate network latency" over time.sleep(1). App builders
// write these to make a mock feel real, and they ship as a pause on every click. Needs both the comment and a
// sleep within three lines; tests, mocks, stories and examples are skipped.
import { CODE, commentLines } from '../text.mjs';

const SAY = /^(?:simulat(?:e|es|ing|ed)|fake|mock(?:ed)?)\s+(?:an?\s+|the\s+|some\s+)?(?:api|network|server|backend|http|async|remote|upload|payment|login|auth)?\s*(?:call|delay|latency|request|response|loading|load|fetch|processing(?:\s+(?:time|delay))?|round\s?trip|wait)\b/i;
const SLEEP = /\bsetTimeout\s*\(|\b(?:asyncio\.|time\.)sleep\s*\(|\btime\.Sleep\s*\(|\bthread::sleep\b|\bThread\.sleep\s*\(|\bdelay\s*\(\s*\d/;
const SKIP = /(?:^|\/)(?:tests?|__tests__|spec|e2e|examples?|samples?|demos?|stories|storybook|__mocks__|mocks?|fixtures?)\/|[._-](?:test|spec|stories|mock)\.[a-z]+$|(?:^|\/)test_[^/]+\.py$|_test\.(?:go|py|rs)$/i;

export default {
  id: 'fake-latency',
  severity: 'P1',
  category: 'code',
  since: '0.3.0',
  what: 'A made-up delay standing in for a backend: "// Simulate API call" over await new Promise(r => setTimeout(r, 1000)).',
  fix: 'Call the real service, or delete the delay; a mock does not need to make people wait.',
  files: CODE,
  check(file) {
    if (SKIP.test(file.path)) return [];
    const out = [];
    for (const c of commentLines(file.path, file.text)) {
      if (!SAY.test(c.text)) continue;
      const start = file.text.lastIndexOf('\n', c.at) + 1;
      let end = start;
      for (let i = 0; i < 4 && end >= 0; i++) end = file.text.indexOf('\n', end + 1);
      if (SLEEP.test(file.text.slice(start, end < 0 ? file.text.length : end))) out.push({ at: c.at, snippet: c.text });
    }
    return out;
  },
};
