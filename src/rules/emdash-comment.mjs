// tellsweep-ok-file emdash-comment: the examples below put em dashes in comments on purpose
// Em dashes in code comments: "// Not realized yet — scroll and try again". Few people type U+2014 into an editor;
// models write it everywhere. 63 of 139 AI-built repos we sampled had one between words in a comment, against 0
// of 13 pre-2022 human projects. Still a habit, not proof, so it is P2 and needs three in one file, and it reports
// the file once. Only between Latin letters or digits, so Chinese ——, Russian or Spanish prose is left alone.
import { CODE, commentLines } from '../text.mjs';

const DASH = /[A-Za-z0-9)\]`'"] ?— ?[A-Za-z0-9(`'"]/;

export default {
  id: 'emdash-comment',
  severity: 'P2',
  category: 'code',
  since: '0.3.0',
  what: 'Three or more code comments in one file with an em dash (U+2014) between words. Reported once a file.',
  fix: 'Use a period, a comma or a colon. It reads the same and nobody wonders who wrote it.',
  files: CODE,
  check(file) {
    const found = commentLines(file.path, file.text).filter((c) => DASH.test(c.text));
    return found.length >= 3 ? [{ at: found[0].at, snippet: `${found.length} comments with em dashes, first: ${found[0].text.slice(0, 80)}` }] : [];
  },
};
