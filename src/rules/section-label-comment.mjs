// A comment that only names a section: "// Helper functions", "# Constants", "// Error handling", "// Main logic".
// The label is a category the code already shows. anti-slop's antislop-code skill (Miqdad Badjuber, MIT) calls these
// empty labels. One turned up in 45 of 200 AI-built repos we sampled and in no code of 13 pre-2022 human projects,
// but plenty of people write "// Constants" by hand, so it stays P2. A label with something after it ("// Helper
// functions for the date picker") is left alone, and so are a note after code on the same line, the tail of a wrapped
// sentence, and built bundles (dist/, *.min.js). Tests are skipped. A label inside a banner of dashes still counts:
// "// ==== Helper Functions ====" is a common AI layout, though Bootstrap 4 drew "Constants" banners by hand.
import { CODE, XCODE_TEST, commentLines, ownLine, wrapsFromAbove } from '../text.mjs';

const LABEL = /^(?:(?:main|core|business) logic|helper functions?|utility functions?|entry point|error handling|note: this is important|constants|styles|main function|imports)\.?$/i;
const BUILT = /(?:^|\/)(?:dist|build)\/|\.(?:min|bundle)\.[cm]?js$/i;
const TEST = /(?:^|\/)(?:tests?|__tests__|spec|e2e|testing)\/|[._-](?:test|spec)\.[a-z]+$|(?:^|\/)test_[^/]+\.py$|_test\.(?:go|py|rs)$/i;

// a label over the items of a list: "// Error handling" above 'errors', 'log', among the other groups of Go's packages
const LISTED = /^[^\n]*\n[ \t]*(["'])(?!\1)[^"'\n]+\1[ \t]*,/;

export default {
  id: 'section-label-comment',
  severity: 'P2',
  category: 'code',
  since: '0.4.0',
  what: 'A comment that is only a section label: "// Helper functions", "# Constants", "// Error handling", "// Main logic".',
  fix: 'Delete it, or say something the code doesn\'t: why these sit together, or what the section is for.',
  files: CODE,
  check: (file) => TEST.test(file.path) || XCODE_TEST.test(file.path) || BUILT.test(file.path) ? [] : commentLines(file.path, file.text)
    .filter((c) => LABEL.test(c.text.trim()) && ownLine(file.text, c.at) && !wrapsFromAbove(file.text, c.at) && !LISTED.test(file.text.slice(c.at, c.at + 400)))
    .map((c) => ({ at: c.at, snippet: c.text.trim() })),
};
