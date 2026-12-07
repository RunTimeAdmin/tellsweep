// tellsweep-ok-file emdash-prose: the examples below put em dashes in prose on purpose
// Em dashes clustered in a Markdown document: "The fix is small — one line — but it matters." One or two
// are a writer's choice; generated docs use them as a rhythm, sentence after sentence. A file with five or more
// between words was found in 58 of 139 AI-built repos we sampled, and in no file of 13 pre-2022 human projects (the
// most any human file had was three). no-ai-slop by Peter Yang (MIT) draws the same line: a few are fine, clusters
// are the tell. Code spans and blocks are skipped, and only dashes between Latin letters or digits count, so
// Chinese —— is left alone. A spaced en dash ("fast – really fast") counts too: Humanizer (blader/humanizer, MIT)
// treats it as the same habit, and counting it reaches 16 more of 200 AI-built repos and no human file. Unspaced
// en dashes in ranges (1–5) don't count. Reported once a file.
import { proseOf } from '../text.mjs';

const DASH = /[A-Za-z0-9)\]*_`'"] ?— ?[A-Za-z0-9(*_`'"]|[A-Za-z0-9)] – [A-Za-z0-9(]/g;
const MIN = 5;

export default {
  id: 'emdash-prose',
  severity: 'P2',
  category: 'prose',
  since: '0.3.0',
  what: 'Five or more em dashes (U+2014), or en dashes with spaces round them, between words in one Markdown file. Reported once a file.',
  fix: 'Keep one or two where they earn it; use periods, commas, colons or parentheses for the rest.',
  files: /\.(?:md|mdx|markdown)$/i,
  check(file) {
    const prose = proseOf(file.text);
    const found = [...prose.matchAll(DASH)];
    if (found.length < MIN) return [];
    const at = found[0].index, line = prose.slice(prose.lastIndexOf('\n', at) + 1, (prose.indexOf('\n', at) + 1 || prose.length + 1) - 1);
    return [{ at, snippet: `${found.length} dashes, first: ${line.trim().slice(0, 80)}` }];
  },
};
