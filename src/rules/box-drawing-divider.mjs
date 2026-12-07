// tellsweep-ok-file box-drawing-divider: the examples in this file
// Comment banners drawn with box-drawing lines ("// ── Setup ────────"). People rule off sections with ----- or
// =====; generated code reaches for U+2500 to U+257F. None in the 5,028 human files of the false-positive corpus.
// Directory trees in comments (├── src) are left alone.
import { CODE, commentLines, dropLines, onlyCommentLine } from '../text.mjs';

const RUN = /[─━═▬]{4,}/u;
const TREE = /[├└┌┐┘┤┬┴┼│┃╭╮╯╰]/u;

export default {
  id: 'box-drawing-divider',
  severity: 'P1',
  category: 'code',
  since: '0.1.0',
  what: 'A comment banner drawn with box-drawing characters ("// ── Helpers ──────────", "# ═══════").',
  fix: 'Delete the banner; a blank line, a plain comment or a new file separates sections.',
  files: CODE,
  check: (file) => commentLines(file.path, file.text)
    .filter((c) => RUN.test(c.text) && !TREE.test(c.text))
    .map((c) => ({ at: c.at, snippet: c.text })),
  // --fix keeps the section name as a plain comment ("// ── Routes ────" becomes "// Routes") and drops a banner
  // with no words; a banner sharing a line with code is left for a person
  remove(file, keep) {
    const wordsOf = (snippet) => snippet.replace(/[─━═▬]+/gu, ' ').replace(/\s+/g, ' ').trim();
    const named = (snippet) => /[\p{L}\p{N}]/u.test(wordsOf(snippet));
    const found = this.check(file).filter((h) => !keep(h.at) && onlyCommentLine(file.text, h.at));
    // first rewrite the named banners, last to first so earlier offsets hold; no line count changes
    let text = file.text;
    for (const h of found.filter((x) => named(x.snippet)).reverse()) text = text.slice(0, h.at) + wordsOf(h.snippet) + text.slice(h.at + h.snippet.length);
    // then drop the banners with no words, found again in the rewritten text
    const empty = this.check({ path: file.path, text }).filter((h) => !keep(h.at) && onlyCommentLine(text, h.at) && !named(h.snippet));
    return { text: dropLines(text, empty.map((h) => h.at)).text, count: found.length };
  },
};
