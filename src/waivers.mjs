// Waivers: a comment that keeps a finding on purpose.
//
//   tellsweep-ok <rule> [<rule>...]: <why>        that line and the next
//   tellsweep-ok-file <rule> [<rule>...]: <why>   the whole file
//
// The older deslop-ok works the same way. The reason is whatever follows the rule names on that line (after a
// colon or " -- ", or neither). It is optional by default; with --require-reason (strict CI) a waiver whose reason
// is under three words keeps nothing, and is reported as waiver-no-reason.
//
// The reason can end with two optional fields, for waivers a team means to revisit:
//
//   tellsweep-ok sql-string-built: legacy admin query; owner=@dba-team expires=2027-03-31
//
// owner= is free text (a handle, a team, an email). expires= is a date, YYYY-MM-DD: after that day (UTC) the waiver
// keeps nothing and is reported as waiver-expired. A date that can't be read counts as expired, so a typo can't
// keep a finding forever. Both are left out of the reason, so the three-word check reads only the words.

import { CODE, commentsOf } from './text.mjs';
import { currentId } from './renamed.mjs';

const WAIVER = /(?:tellsweep|deslop)-ok(-file)?((?:[ \t,]+[a-z0-9]+(?:-[a-z0-9]+)+)+)([^\n]*)/g;
export const MIN_REASON_WORDS = 3;

const FIELD = /(?:^|[\s;,])(owner|expires)=(\S*)/g;

const spans = new WeakMap();
function inComment(f, at) {
  if (!spans.has(f)) spans.set(f, commentsOf(f.path, f.text).map((c) => [c.at, c.at + c.text.length]));
  return spans.get(f).some(([a, b]) => at >= a && at < b);
}

/* every waiver in the files: [{ path, at, whole, ids, reason, owner, expires }]; owner and expires are null when
   the waiver doesn't give them */
export function waivers(files) {
  const out = [];
  // noWaivers: --no-waivers, for a check that the code being checked can't switch off
  for (const f of files) if (!f.noWaivers) for (const m of f.text.matchAll(WAIVER)) {
    // in code, only a waiver in a comment counts: one inside a string (a constant holding the waiver words)
    // reads as data to a reviewer, and would hide every finding in the file
    if (CODE.test(f.path) && !inComment(f, m.index)) continue;
    // the reason ends where the comment does
    const tail = m[3].split(/\*\/|-->|#\}|%>|\}\}/)[0];
    const fields = { owner: null, expires: null };
    for (const [, k, v] of tail.matchAll(FIELD)) fields[k] = v.replace(/[;,.]+$/, '');
    const bare = fields.owner === null && fields.expires === null ? tail : tail.replace(FIELD, ' ').replace(/[\s;,]+$/, '');
    const reason = bare.replace(/^[\s:;,.\u2013\u2014-]+/, '').trim();
    out.push({ path: f.path, file: f, at: m.index, whole: !!m[1], ids: m[2].split(/[ \t,]+/).filter(Boolean).map(currentId), reason, ...fields });
  }
  return out;
}

/* today as YYYY-MM-DD, in UTC, the same on every runner */
export const today = () => new Date().toISOString().slice(0, 10);
/* expires= that is a real calendar date */
export const validDate = (d) => {
  const t = /^\d{4}-\d{2}-\d{2}$/.test(d) ? new Date(d + 'T00:00:00Z') : null;
  return !!t && !isNaN(t) && t.toISOString().slice(0, 10) === d;
};
/* past its expires= date, or with one that isn't a date; a waiver without expires= never lapses */
export const isExpired = (w, now = today()) => w.expires !== null && (!validDate(w.expires) || w.expires < now);

/* a reason worth the name: a few words, not "ok" or "fine" */
export const hasReason = (w) => w.reason.split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)).length >= MIN_REASON_WORDS;

/* (path, rule id, line) => whether a waiver keeps a finding there. known: rule ids the waiver may name. */
export function keeper(files, known, { lineOf, requireReason = false } = {}) {
  const kept = new Set();
  for (const w of waivers(files)) {
    if ((requireReason && !hasReason(w)) || isExpired(w)) continue;
    const line = w.whole ? '*' : lineOf(w.file, w.at);
    for (const id of w.ids.filter((x) => known(x))) kept.add(`${w.path}|${id}|${line}`).add(`${w.path}|${id}|${line === '*' ? '*' : line + 1}`);
  }
  return (path, id, line) => kept.has(`${path}|${id}|${line}`) || kept.has(`${path}|${id}|*`);
}
