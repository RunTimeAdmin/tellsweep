// Markdown headings that open with an emoji ("## 🚀 Getting started"): the house style of generated READMEs.
// Bullets that open with one ("- ✅ Fast") count too, once a file has three of them.
import { proseOf } from '../text.mjs';

const BULLET = /^[ \t]*[-*+][ \t]+(?:\p{Extended_Pictographic}|\p{Regional_Indicator})[^\n]*/gmu;
const HEADING = /^#{1,6}[ \t]+(?:\p{Extended_Pictographic}|\p{Regional_Indicator})[^\n]*/gmu;

export default {
  id: 'md-emoji-heading',
  severity: 'P2',
  category: 'prose',
  since: '0.1.0',
  what: 'Markdown headings that start with an emoji ("## 🚀 Getting started"), or three or more bullets that do ("- ✅ Fast").',
  fix: 'Drop the emoji; let the heading say it.',
  files: /\.(?:md|mdx|markdown)$/i,
  check: (file) => {
    const prose = proseOf(file.text);
    const found = (re) => [...prose.matchAll(re)].map((m) => ({ at: m.index, snippet: m[0] }));
    const bullets = found(BULLET);
    return [...found(HEADING), ...(bullets.length >= 3 ? bullets : [])];
  },
};
