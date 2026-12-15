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
    // one pass over the original offsets, last to first, so each edit leaves the offsets before it as they were: a
    // named banner is rewritten in place, one with no words is dropped. Finding the empty ones again in the rewritten
    // text would give offsets that keep() reads against the original, and could drop a banner a waiver keeps
    let text = file.text;
    for (const h of [...found].sort((a, b) => b.at - a.at)) {
      text = named(h.snippet) ? text.slice(0, h.at) + wordsOf(h.snippet) + text.slice(h.at + h.snippet.length) : dropLines(text, [h.at]).text;
    }
    return { text, count: found.length };
  },
};
