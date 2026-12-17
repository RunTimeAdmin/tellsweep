// tellsweep-ok-file ascii-banner-comment: the examples in this file
// Section names fenced with runs of dashes or equals signs, four or more in one file: "// ---- Helpers ----",
// "# === CONFIG ===", "/* ========== Routes ========== */". People draw one now and then (Rails, Ghost and Django
// each have a few, Django's locks.py three), so a few are fine; a file ruled into sections this way is the generated
// layout. Files with four or more turned up in 42 of 200 AI-built repos we sampled and in 1 of 34 pre-2022 human
// projects (a config file in CTFd). PEM armor in a doc comment (-----BEGIN CERTIFICATE-----) is not a banner. The idea comes from the "decorative separators" entry of antislop's antislop-code skill (Miqdad
// Badjuber, MIT); box-drawing-divider covers the same banner drawn with U+2500 lines. Built bundles are skipped.
import { CODE, commentLines, ownLine } from '../text.mjs';

const BANNER = /^([-=])\1{2,}\s*[^-=\s][^-=]{0,60}?\s*\1{3,}$/;
const BUILT = /(?:^|\/)(?:dist|build)\/|\.(?:min|bundle)\.[cm]?js$/i;
const MIN = 4;
const PEM = /^-{5}(?:BEGIN|END) /;

export default {
  id: 'ascii-banner-comment',
  severity: 'P2',
  category: 'code',
  since: '0.30.0',
  what: 'Four or more section banners of dashes or equals signs in one file ("// ---- Helpers ----", "# === CONFIG ===").',
  fix: 'Drop the fences: a plain comment, a blank line or a smaller file separates sections.',
  files: CODE,
  check(file) {
    if (BUILT.test(file.path)) return [];
    const found = commentLines(file.path, file.text)
      .filter((c) => BANNER.test(c.text.trim()) && !PEM.test(c.text.trim()) && /\p{L}/u.test(c.text) && ownLine(file.text, c.at))
      .map((c) => ({ at: c.at, snippet: c.text.trim() }));
    return found.length >= MIN ? found : [];
  },
};
