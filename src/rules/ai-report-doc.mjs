// A Markdown report an agent wrote about its own session and left in the repo: IMPLEMENTATION_SUMMARY.md,
// REAL_FIX_APPLIED.md, CHRONOS2_INTEGRATION_COMPLETE.md, SESSION_SUMMARY.md, VERCEL_FIX.md. They describe one chat's
// work to the person in it, go stale at the next commit, and crowd the root. Shouting-case names only, so a
// person's CHANGES.md, RELEASE_NOTES.md or MIGRATION_GUIDE.md is left alone.
const NAME = /(?:^|\/)([A-Z][A-Z0-9]*(?:[_-][A-Z0-9]+)+)\.md$/;
const WORK = new Set(['IMPLEMENTATION', 'FIX', 'FIXES', 'BUGFIX', 'BUGFIXES', 'BUG', 'REFACTOR', 'REFACTORING', 'SESSION', 'TASK', 'PHASE', 'INTEGRATION', 'MIGRATION', 'CHANGES', 'IMPROVEMENTS', 'DEBUG', 'DEBUGGING', 'WORK']);
const DONE = new Set(['SUMMARY', 'COMPLETE', 'COMPLETED', 'DONE', 'APPLIED', 'REPORT', 'STATUS', 'PROGRESS', 'RESULTS', 'LOG']);

export function isReport(path) {
  const m = NAME.exec(path);
  if (!m) return false;
  const words = m[1].split(/[_-]/).map((w) => w.replace(/\d+$/, ''));
  const last = words[words.length - 1];
  if (['COMPLETE', 'COMPLETED', 'APPLIED', 'FIX', 'FIXES'].includes(last)) return true;
  if (last === 'SUMMARY') return true; // PROJECT_SUMMARY.md, CRYPTO_SESSION_SUMMARY.md
  return words.some((w) => WORK.has(w)) && words.some((w) => DONE.has(w));
}

export default {
  id: 'ai-report-doc',
  severity: 'P1',
  category: 'tool-files',
  since: '0.3.0',
  what: 'An agent\'s report on its own session committed as a doc: IMPLEMENTATION_SUMMARY.md, BUG_FIXES_APPLIED.md, INTEGRATION_COMPLETE.md.',
  fix: 'Move anything still true into the README, CHANGELOG or a commit message, then delete it.',
  files: /\.md$/,
  pathOnly: true,
  check: (file) => isReport(file.path) ? [{ at: null, snippet: file.path }] : [],
};
