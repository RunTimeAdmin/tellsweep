// tellsweep-ok-file change-label-comment: the header quotes the labels the rule looks for, as examples
// A comment that narrates an edit instead of explaining the code: "// FIX: Removed the status card", "# NEW:
// prefer shorter holds", "// CRITICAL FIX: get the real sub-nodes", "// UPDATED: now uses the SDK". It is the
// diff talking; after the commit, nobody knows what it was fixed from. Capital labels only, and FIX: only when a
// change verb follows, so a person's "FIX: breaks on Windows" to-do is left alone.
import { CODE, XCODE_TEST, commentLines, hits } from '../text.mjs';

const LABEL = /^(?:(?:CRITICAL |IMPORTANT |BUG ?)?FIXED|UPDATED|CHANGED|NEW|ADDED|MODIFIED|REMOVED|REFACTORED)\s*:[^\n]*|^(?:CRITICAL |IMPORTANT |BUG ?)?FIX\s*:\s*(?:[Rr]emoved|[Aa]dded|[Cc]hanged|[Rr]eplaced|[Mm]oved|[Nn]ow|[Uu]se[ds]?|[Ss]witched|[Uu]pdated|[Rr]enamed|[Dd]ropped|[Mm]ade)\b[^\n]*|\b(?:CRITICAL|IMPORTANT) FIX\b[^\n]*/gm;
const TEST = /(?:^|\/)(?:tests?|__tests__|spec|e2e)\/|[._-](?:test|spec)\.[a-z]+$|(?:^|\/)test_[^/]+\.py$|_test\.(?:go|py|rs)$/i;

export default {
  id: 'change-label-comment',
  severity: 'P2',
  category: 'code',
  since: '0.3.0',
  what: 'A comment that labels an edit instead of explaining the code: "// FIX: Removed the status card", "# NEW: prefer shorter holds", "// CRITICAL FIX: ...".',
  fix: 'Put the change in the commit message; keep a comment only if it says why the code is this way.',
  files: CODE,
  check: (file) => TEST.test(file.path) || XCODE_TEST.test(file.path) ? [] : hits(commentLines(file.path, file.text), LABEL),
};
