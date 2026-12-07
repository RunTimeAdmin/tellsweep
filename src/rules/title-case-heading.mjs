// Headings In Title Case, Every One Of Them. Humanizer (blader/humanizer, MIT) lists it among the decorative
// headings of generated text. Plenty of style guides use title case, so one heading means nothing; the rule looks
// at the long headings (four words or more, level 2 and down) and reports a file where at least four of them are
// in title case and they make up 90% or more of the long ones. That held in 18 of 200 AI-built repos we sampled
// and in no file of 13 pre-2022 human projects. Reported once a file.
import { proseOf } from '../text.mjs';

const LONG = /^#{2,6}[ \t]+\S+(?:[ \t]+\S+){3,}[ \t]*$/gm;
const TITLE = /^#{2,6}[ \t]+(?:(?:[A-Z][\w'’-]*|a|an|the|and|or|of|to|in|on|for|with|by|at|vs\.?|&)[ \t]+){3,}[A-Z][\w'’-]*[ \t]*$/;
const MIN = 4, SHARE = 0.9;

export default {
  id: 'title-case-heading',
  severity: 'P2',
  category: 'prose',
  since: '0.4.0',
  what: 'A Markdown file whose long headings are nearly all In Title Case (four or more, and 90% of the headings of four words or more). Reported once a file.',
  fix: 'Use sentence case: capitalize the first word and names.',
  files: /\.(?:md|mdx|markdown)$/i,
  check(file) {
    const long = [...proseOf(file.text).matchAll(LONG)];
    const title = long.filter((m) => TITLE.test(m[0]));
    if (title.length < MIN || title.length / long.length < SHARE) return [];
    return [{ at: title[0].index, snippet: `${title.length} of ${long.length} long headings in Title Case, first: ${title[0][0].trim().slice(0, 70)}` }];
  },
};
