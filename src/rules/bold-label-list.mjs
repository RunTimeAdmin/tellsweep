// A Markdown file built from bold-label bullets: "- **Performance:** Performance has been improved." Humanizer
// (blader/humanizer, MIT) calls it bold as decoration: every item gets a label and a colon whether the label says
// anything or not. People write a few of these; generated docs are made of them. A file with 25 or more was found
// in 90 of 200 AI-built repos we sampled, and in no file of 13 pre-2022 human projects (the most any had was 19, in
// Vue's CONTRIBUTING.md). Reported once a file.
import { proseOf } from '../text.mjs';

const LABEL = /^[ \t]*(?:[-*+]|\d+\.)[ \t]+\*\*[^*\n]{1,40}(?::\*\*|\*\*:)/gm;
const MIN = 25;
// A changelog that release-please, semantic-release or standard-version writes opens each line with the commit's scope
// ("* **deps:** bump x"). That bold word is one lowercase name, and the tool put it there.
const CHANGELOG = /(?:^|\/)[^/]*(?:changelog|release[-_ ]?notes|history)[^/]*$/i;
const SCOPE = /\*\*[a-z0-9][\w@/.,-]*:\*\*$/;

export default {
  id: 'bold-label-list',
  severity: 'P2',
  category: 'prose',
  since: '0.4.0',
  what: 'A Markdown file with 25 or more bullets that open with a bold label and a colon ("- **Speed:** ..."). Reported once a file.',
  fix: 'Keep labels where a reader scans for them; turn the rest into plain bullets or sentences.',
  files: /\.(?:md|mdx|markdown)$/i,
  check(file) {
    const log = CHANGELOG.test(file.path);
    const found = [...proseOf(file.text).matchAll(LABEL)].filter((m) => !log || !SCOPE.test(m[0]));
    if (found.length < MIN) return [];
    return [{ at: found[0].index, snippet: `${found.length} bold-label bullets, first: ${found[0][0].trim().slice(0, 60)}` }];
  },
};
