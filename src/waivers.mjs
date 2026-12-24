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
//   tellsweep-ok <rule>: legacy admin query; owner=@dba-team expires=2027-03-31
//
// owner= is free text (a handle, a team, an email). expires= is a date, YYYY-MM-DD: after that day (UTC) the waiver
// keeps nothing and is reported as waiver-expired. A date that can't be read counts as expired, so a typo can't
// keep a finding forever. Both are left out of the reason, so the three-word check reads only the words.

import { CODE, PROSE, commentsOf, proseOf } from './text.mjs';
import { currentId } from './renamed.mjs';

const WAIVER = /(?:tellsweep|deslop)-ok(-file)?((?:[ \t,]+[a-z0-9]+(?:-[a-z0-9]+)+)+)([^\n]*)/g;
export const MIN_REASON_WORDS = 3;

const FIELD = /(?:^|[\s;,])(owner|expires)=(\S*)/g;

// a stylesheet's strings are matched too, so that a /* in one doesn't start a comment
const CSS_PARTS = /"(?:\\[\s\S]|[^"\\\n])*"|'(?:\\[\s\S]|[^'\\\n])*'|\/\*[\s\S]*?(?:\*\/|$)/g;
const HTML_PARTS = /<!--[\s\S]*?(?:-->|$)|<(script|style)\b([^<>]*)>([\s\S]*?)(?:<\/\1\s*>|$)/gi;
// comments of the template languages written in .html files (Jinja, Handlebars, Go, ERB, Django): [opens, closes].
// Read backwards from a waiver, over at most TEMPLATE_BACK characters, so a page full of "{# " costs nothing
const TEMPLATE = [[/\{#[\s-]/g, '#}'], [/\{\{~?!/g, '}}'], [/\{\{-?\s*\/\*/g, '*/'], [/<%(?:#|--)/g, '%>'], [/\{%-?\s*comment\b/g, 'endcomment']];
const TEMPLATE_BACK = 2000;
function inTemplateComment(text, at) {
  const before = text.slice(Math.max(0, at - TEMPLATE_BACK), at);
  return TEMPLATE.some(([open, close]) => { const m = [...before.matchAll(open)].pop(); return m && before.indexOf(close, m.index) < 0; });
}
const span = (at, text) => [at, at + text.length];
const cssComments = (text, at = 0) => [...text.matchAll(CSS_PARTS)].filter((m) => m[0].startsWith('/*')).map((m) => span(at + m.index, m[0]));
const scriptComments = (path, text, at = 0) => commentsOf(path, text).map((c) => span(at + c.at, c.text));
function htmlComments(text) {
  const out = [];
  for (const m of text.matchAll(HTML_PARTS)) {
    if (!m[1]) { out.push(span(m.index, m[0])); continue; }
    const body = m[3], at = m.index + m[0].indexOf('>') + 1;
    if (m[1].toLowerCase() === 'style') out.push(...cssComments(body, at));
    // JSON or a client-side template in a <script> has no comments of its own: the whole block counts, as JSON does
    else if (/\btype\s*=\s*["']?(?!module\b|(?:text|application)\/(?:java|ecma|type)script\b|text\/(?:babel|jsx)\b)[\w+./-]/i.test(m[2])) out.push(span(at, body));
    else out.push(...scriptComments('x.js', body, at));
  }
  return out;
}
/* where a waiver can sit in a file whose format has comments, as [start, end] offsets; null for the rest (JSON, YAML,
   .env, plain text), where it counts anywhere */
const commentSpans = ({ path, text }) => (CODE.test(path) ? scriptComments(path, text) : /\.css$/i.test(path) ? cssComments(text) : /\.html?$/i.test(path) ? htmlComments(text) : null);

const spans = new WeakMap();
function inComment(f, at) {
  if (!spans.has(f)) spans.set(f, commentSpans(f));
  const found = spans.get(f);
  return !found || found.some(([a, b]) => at >= a && at < b) || (/\.html?$/i.test(f.path) && inTemplateComment(f.text, at));
}

/* where a waiver in Markdown or text sits: 'prose', a 'fence' (a code block) or 'inline' code. A document that shows
   how a waiver is written holds one of the last two, and means it as an example. */
const prose = new WeakMap();
function place(f, at) {
  if (!prose.has(f)) prose.set(f, proseOf(f.text));
  const shown = prose.get(f);
  if (shown[at] !== ' ') return 'prose';
  const a = f.text.lastIndexOf('\n', at - 1) + 1, e = f.text.indexOf('\n', at);
  return shown.slice(a, e < 0 ? undefined : e).trim() ? 'inline' : 'fence';
}

/* every waiver in the files: [{ path, at, whole, ids, reason, owner, expires, example }]; owner and expires are null
   when the waiver doesn't give them. example: it sits in a document's code block, where it can keep the line it is on
   and the next (a sample key in a shell snippet), but is not reported for having lapsed or giving no reason: a
   finding it no longer keeps is reported on its own */
export function waivers(files) {
  const out = [];
  // noWaivers: --no-waivers, for a check that the code being checked can't switch off
  for (const f of files) if (!f.noWaivers) for (const m of f.text.matchAll(WAIVER)) {
    // in code, CSS and HTML, only a waiver in a comment counts: one inside a string (a constant holding the waiver
    // words) reads as data to a reviewer, and would hide every finding in the file
    if (!inComment(f, m.index)) continue;
    const at = PROSE.test(f.path) ? place(f, m.index) : 'prose';
    if (at === 'inline' || (at === 'fence' && m[1])) continue; // an example can't keep a whole document
    // the reason ends where the comment does
    const tail = m[3].split(/\*\/|-->|#\}|%>|\}\}/)[0];
    const fields = { owner: null, expires: null };
    for (const [, k, v] of tail.matchAll(FIELD)) fields[k] = v.replace(/[;,.]+$/, '');
    const bare = fields.owner === null && fields.expires === null ? tail : tail.replace(FIELD, ' ').replace(/[\s;,]+$/, '');
    const reason = bare.replace(/^[\s:;,.\u2013\u2014-]+/, '').trim();
    out.push({ path: f.path, file: f, at: m.index, whole: !!m[1], ids: m[2].split(/[ \t,]+/).filter(Boolean).map(currentId), reason, ...fields, example: at === 'fence' });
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
