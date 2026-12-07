// A Markdown heading that reports a task done: "### 2. Configuration Applied ✅", "## Implementation Complete",
// "**Status:** ✅ Complete". It is a progress note to the person in the chat, and it is out of date the day after.
// 37 of 139 AI-built repos we sampled had one, none of 13 pre-2022 human projects did. md-emoji-heading already
// catches the heading that opens with an emoji; this one catches the tick at the end.
import { proseOf } from '../text.mjs';

const DONE = new RegExp([
  String.raw`^#{1,6}[ \t][^\n]*?(?:✅|✔️?|☑️?)[ \t]*$`,
  String.raw`^#{1,6}[ \t][^\n]*\b(?:Implementation|Integration|Migration|Refactor(?:ing)?|Setup|Phase[ \t]+\d+|Step[ \t]+\d+|Task[ \t]+\d+|Fix(?:es)?|Work)[ \t]+(?:Complete|Completed|COMPLETE|COMPLETED|Done|DONE)[ \t]*!*[ \t]*$`,
  String.raw`^[ \t]*(?:[-*][ \t]+)?\*\*Status:?\*\*:?[ \t]*(?:✅|✔️?)[^\n]*`,
].join('|'), 'gmu');

export default {
  id: 'done-heading',
  severity: 'P2',
  category: 'prose',
  since: '0.3.0',
  what: 'A Markdown heading or status line that reports a task done: "### Configuration Applied ✅", "## Implementation Complete", "**Status:** ✅ Complete".',
  fix: 'Say what the thing is or does; leave progress to the issue tracker or the changelog.',
  files: /\.(?:md|mdx|markdown)$/i,
  check: (file) => [...proseOf(file.text).matchAll(DONE)].map((m) => ({ at: m.index, snippet: m[0].trim() })),
};
