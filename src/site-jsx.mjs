// The look-and-copy rules for React components (.jsx, .tsx): the words a reader sees in JSX, and inline
// style={{ ... }} objects. Findings use the site rule ids, so .tellsweeprc.json levels and tellsweep-ok waivers
// (in JSX: {/* tellsweep-ok slop-copy: a real door is unlocked here */}) work the same as on HTML.
//
// Only the rules about the generated look and wording run here. The accessibility and search checks need a whole
// page, and a component is a piece of one, so they would mostly raise false alarms. It reads JSX with patterns,
// not a parser (tellsweep has no dependencies), so copy built in JavaScript (a string in a variable, a map over
// an array) is not seen.
import { SITE_RULES, lineOf, clip, SLOP, METRIC, FILLER, URGENCY, CLAIM, PROOF, EMOJI, PURPLE, BLUE, CYAN, stockCues } from './site.mjs';
import { keeper } from './waivers.mjs';

export const isJsxFile = (path) => /\.[jt]sx$/i.test(path);
// tests, stories and fixtures hold sample copy (lorem ipsum, "feature one") on purpose
const SAMPLE = /(?:^|\/)(?:__tests__|__fixtures__|fixtures?|tests?|stories|__mocks__)\/|\.(?:test|spec|stories|story)\.[jt]sx$/i;
export const JSX_RULES = ['slop-copy', 'invented-metric', 'filler-copy', 'fake-urgency', 'unverified-claim', 'proof-claim', 'emoji-icon', 'purple-gradient', 'trust-gradient', 'numbered-eyebrow', 'scroll-cue'];

const blank = (s) => s.replace(/[^\n]/g, ' ');
/* the JSX tags in a text, as [{ index, 0: tag }] like matchAll gives: <Name ...>, </Name>, <Name />, or a fragment
   <> </>. An attribute value can be a quoted string or a {expression} with one more level of braces inside it. This
   is a scanner that reads each character once per tag: as a regular expression, the spaces after a tag's name could
   be split three ways, and 10 KB of them after an unclosed "<a" took minutes. */
export function tagsOf(text) {
  const out = [];
  for (let from = text.indexOf('<'); from >= 0;) {
    const end = tagEnd(text, from);
    if (end > 0) out.push({ index: from, 0: text.slice(from, end) });
    from = text.indexOf('<', end > 0 ? end : from + 1);
  }
  return out;
}
const NAME = /[A-Za-z][\w.:-]*/y;
const SPACE = /\s/;
/* where the tag that starts at `from` ends, or -1 when it isn't one */
function tagEnd(text, from) {
  let i = from + 1;
  if (text[i] === '/') i++;
  NAME.lastIndex = i;
  const name = NAME.exec(text);
  if (name) i += name[0].length;
  if (!name || !SPACE.test(text[i] ?? '')) { // nothing but spaces and a / can come before the >
    while (SPACE.test(text[i] ?? '')) i++;
    if (text[i] === '/') i++;
    return text[i] === '>' ? i + 1 : -1;
  }
  for (let depth = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '{') { if (++depth > 2) return -1; }
    else if (c === '}') { if (--depth < 0) return -1; }
    else if (depth) continue; // inside an expression a quote or a > is code
    else if (c === '>') return i + 1;
    else if (c === '<') return -1;
    else if (c === '"' || c === "'") { i = text.indexOf(c, i + 1); if (i < 0) return -1; }
  }
  return -1;
}

/* the words a reader sees, blanked in place elsewhere so positions still give line numbers: the text between JSX
   tags (minus {expressions}) and the alt, title, aria-label and placeholder strings */
export function jsxText(text) {
  const out = blank(text).split('');
  const keep = (from, s) => { for (let i = 0; i < s.length; i++) if (s[i] !== '\n') out[from + i] = s[i]; };
  const tags = tagsOf(text);
  for (let i = 0; i < tags.length; i++) {
    const t = tags[i];
    for (const a of t[0].matchAll(/\s(?:alt|title|aria-label|placeholder)\s*=\s*(?:"([^"]*)"|'([^']*)')/g)) {
      const v = a[1] ?? a[2];
      keep(t.index + a.index + a[0].length - v.length - 1, v);
    }
    if (i + 1 === tags.length) continue;
    const from = t.index + t[0].length, to = tags[i + 1]?.index ?? from;
    const between = text.slice(from, to);
    // between two tags is copy, unless it reads as code (a generic such as Map<string, Item> also looks like a tag)
    if (!/[A-Za-z]/.test(between) || /[;=]|\breturn\b|&&|\|\||\)\s*\{|\b(?:const|let|if|function|import|export)\b/.test(between)) continue;
    keep(from, between.replace(/\{(?:[^{}]|\{[^{}]*\})*\}/g, blank));
  }
  return out.join('');
}

const gradientId = (v) => {
  if (!/gradient\(/i.test(v)) return null;
  const g = v.toLowerCase();
  if (PURPLE.some((h) => g.includes(h)) || /\b(?:purple|violet|indigo)\b/.test(g)) return 'purple-gradient';
  if ((BLUE.some((h) => g.includes(h)) || /\bblue\b/.test(g)) && (CYAN.some((h) => g.includes(h)) || /\b(?:cyan|aqua)\b/.test(g))) return 'trust-gradient';
  return null;
};

export function lintJsx(files, { requireReason = false } = {}) {
  const out = [];
  const add = (id, f, at, snippet) => out.push({ severity: SITE_RULES[id][0], id, file: f.path, line: lineOf(f, at), snippet: clip(snippet) });
  for (const f of files) {
    if (SAMPLE.test(f.path)) continue;
    const v = jsxText(f.text);
    const words = (re, id) => { for (const m of v.matchAll(re)) add(id, f, m.index, v.slice(Math.max(0, m.index - 35), m.index + m[0].length + 35)); };
    words(METRIC, 'invented-metric'); words(FILLER, 'filler-copy'); words(SLOP, 'slop-copy');
    words(CLAIM, 'unverified-claim'); words(URGENCY, 'fake-urgency'); words(PROOF, 'proof-claim');
    stockCues(f.text, v, (id, at, snip) => add(id, f, at, snip));
    for (const e of EMOJI) {
      if (!f.text.includes(e)) continue;
      const re = new RegExp(`<(?:h[1-6]|button|li)\\b[^<>]*>[^<{]*${e}|<\\w+\\b[^<>]*class(?:Name)?=["'][^"']*icon[^"']*["'][^<>]*>[^<{]*${e}`, 'gu');
      for (const m of f.text.matchAll(re)) add('emoji-icon', f, m.index, m[0]);
    }
    // inline styles: style={{ background: 'linear-gradient(135deg, #7c3aed, #4f46e5)' }}
    for (const m of f.text.matchAll(/\bstyle\s*=\s*\{\{([^{}]*)\}\}/g)) {
      for (const d of m[1].matchAll(/\b(background(?:Image)?)\s*:\s*(["'`])([^"'`]*)\2/g)) {
        const id = gradientId(d[3]);
        if (id) add(id, f, m.index, `${d[1]}: ${d[3]}`);
      }
    }
  }
  const isKept = keeper(files, (id) => !!SITE_RULES[id], { lineOf, requireReason });
  return out.filter((x) => !isKept(x.file, x.id, x.line));
}
