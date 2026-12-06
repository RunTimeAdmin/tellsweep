// Waivers: a comment that keeps a finding on purpose.
//
//   tellsweep-ok <rule> [<rule>...]: <why>        that line and the next
//   tellsweep-ok-file <rule> [<rule>...]: <why>   the whole file
//
// The older deslop-ok works the same way. The reason is whatever follows the rule names on that line (after a
// colon or " -- ", or neither). It is optional by default; with --require-reason (strict CI) a waiver whose reason
// is under three words keeps nothing, and is reported as waiver-no-reason.

const WAIVER = /(?:tellsweep|deslop)-ok(-file)?((?:[ \t,]+[a-z0-9]+(?:-[a-z0-9]+)+)+)([^\n]*)/g;
export const MIN_REASON_WORDS = 3;

/* every waiver in the files: [{ path, at, whole, ids, reason }] */
export function waivers(files) {
  const out = [];
  for (const f of files) for (const m of f.text.matchAll(WAIVER)) {
    // the reason ends where the comment does
    const reason = m[3].split(/\*\/|-->|#\}|%>|\}\}/)[0].replace(/^[\s:;,.\u2013\u2014-]+/, '').trim();
    out.push({ path: f.path, file: f, at: m.index, whole: !!m[1], ids: m[2].split(/[ \t,]+/).filter(Boolean), reason });
  }
  return out;
}

/* a reason worth the name: a few words, not "ok" or "fine" */
export const hasReason = (w) => w.reason.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length >= MIN_REASON_WORDS;

/* (path, rule id, line) => whether a waiver keeps a finding there. known: rule ids the waiver may name. */
export function keeper(files, known, { lineOf, requireReason = false } = {}) {
  const kept = new Set();
  for (const w of waivers(files)) {
    if (requireReason && !hasReason(w)) continue;
    const line = w.whole ? '*' : lineOf(w.file, w.at);
    for (const id of w.ids.filter((x) => known(x))) kept.add(`${w.path}|${id}|${line}`).add(`${w.path}|${id}|${line === '*' ? '*' : line + 1}`);
  }
  return (path, id, line) => kept.has(`${path}|${id}|${line}`) || kept.has(`${path}|${id}|*`);
}
