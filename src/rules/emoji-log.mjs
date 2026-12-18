// Log and print lines decorated with the emoji generated code favors: console.log("🚀 Server running"),
// print("✅ Done"). None in the human corpus; test files are skipped. Swift since 0.31.0: an AI-built sample had it in
// 19 of 123 Swift apps, human Swift (30 projects, 2021 and early 2024) in one, RxSwift's two "⚠️" warnings.
// tellsweep-ok-file emoji-log box-drawing-divider: the examples above and below
import { XCODE_TEST } from '../text.mjs';

const CALL = /(?:\b(?:puts|echo)\s+["'][^\n]*?|(?:\bconsole\.(?:log|info|warn|error|debug)|\bprint|\bprintln!?|\beprintln!|\bfmt\.(?:Print|Fprint)(?:ln|f)?|\blog(?:ger)?\.(?:info|debug|warn|warning|error|log|success)|\blogging\.(?:info|debug|warning|error))\s*\([^\n]*?)(?:🚀|✨|🎉|🔥|💡|📦|🔍|✅|❌|⚠️|🛑|📝|🎯|💥|⚡|🧹|🔧|📊|🤖|👉|🙌|💾|🌐|🔑|⏳)/gu;
const TEST = /(?:^|\/)(?:tests?|__tests__|spec|e2e)\/|[._-](?:test|spec)\.[a-z]+$/i;

export default {
  id: 'emoji-log',
  severity: 'P1',
  category: 'code',
  since: '0.1.0',
  what: 'A log or print line decorated with emoji ("console.log(\'🚀 Server running\')", "print(\'✅ Done\')").',
  fix: 'Drop the emoji; log plain text that a person can grep.',
  files: /\.(?:[cm]?[jt]sx?|py|rb|go|rs|php|sh|bash|zsh|swift)$/i,
  check: (file) => TEST.test(file.path) || XCODE_TEST.test(file.path) ? [] : [...file.text.matchAll(CALL)].map((m) => ({ at: m.index, snippet: m[0] })),
};
