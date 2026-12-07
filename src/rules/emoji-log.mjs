// Log and print lines decorated with the emoji generated code favors: console.log("🚀 Server running"),
// print("✅ Done"). None in the human corpus; test files are skipped.
// tellsweep-ok-file emoji-log box-drawing-divider: the examples above and below
const CALL = /(?:\b(?:puts|echo)\s+["'][^\n]*?|(?:\bconsole\.(?:log|info|warn|error|debug)|\bprint|\bprintln!?|\beprintln!|\bfmt\.(?:Print|Fprint)(?:ln|f)?|\blog(?:ger)?\.(?:info|debug|warn|warning|error|log|success)|\blogging\.(?:info|debug|warning|error))\s*\([^\n]*?)(?:🚀|✨|🎉|🔥|💡|📦|🔍|✅|❌|⚠️|🛑|📝|🎯|💥|⚡|🧹|🔧|📊|🤖|👉|🙌|💾|🌐|🔑|⏳)/gu;
const TEST = /(?:^|\/)(?:tests?|__tests__|spec|e2e)\/|[._-](?:test|spec)\.[a-z]+$/i;

export default {
  id: 'emoji-log',
  severity: 'P1',
  category: 'code',
  since: '0.1.0',
  what: 'A log or print line decorated with emoji ("console.log(\'🚀 Server running\')", "print(\'✅ Done\')").',
  fix: 'Drop the emoji; log plain text that a person can grep.',
  files: /\.(?:[cm]?[jt]sx?|py|rb|go|rs|php|sh|bash|zsh)$/i,
  check: (file) => TEST.test(file.path) ? [] : [...file.text.matchAll(CALL)].map((m) => ({ at: m.index, snippet: m[0] })),
};
