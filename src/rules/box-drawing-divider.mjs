// tellsweep-ok-file box-drawing-divider: the examples in this file
// Comment banners drawn with box-drawing lines ("// ── Setup ────────"). People rule off sections with ----- or
// =====; generated code reaches for U+2500 to U+257F. None in the 5,028 human files of the false-positive corpus.
// Directory trees in comments (├── src) are left alone.
import { CODE, commentLines } from '../text.mjs';

const RUN = /[─━═▬]{4,}/u;
const TREE = /[├└┌┐┘┤┬┴┼│┃╭╮╯╰]/u;

export default {
  id: 'box-drawing-divider',
  severity: 'P1',
  what: 'A comment banner drawn with box-drawing characters ("// ── Helpers ──────────", "# ═══════").',
  fix: 'Delete the banner; a blank line, a plain comment or a new file separates sections.',
  files: CODE,
  check: (file) => commentLines(file.path, file.text)
    .filter((c) => RUN.test(c.text) && !TREE.test(c.text))
    .map((c) => ({ at: c.at, snippet: c.text })),
};
