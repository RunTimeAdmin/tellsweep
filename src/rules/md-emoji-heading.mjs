// Markdown headings that open with an emoji ("## 🚀 Getting started"): the house style of generated READMEs.
import { proseOf } from '../text.mjs';

const HEADING = /^#{1,6}[ \t]+(?:\p{Extended_Pictographic}|\p{Regional_Indicator})[^\n]*/gmu;

export default {
  id: 'md-emoji-heading',
  severity: 'P2',
  what: 'Markdown headings that start with an emoji ("## 🚀 Getting started", "### ✨ Features").',
  fix: 'Drop the emoji; let the heading say it.',
  files: /\.(?:md|mdx|markdown)$/i,
  check: (file) => [...proseOf(file.text).matchAll(HEADING)].map((m) => ({ at: m.index, snippet: m[0] })),
};
