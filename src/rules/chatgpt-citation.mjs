// Citation markers ChatGPT puts in its answers, which survive a copy and paste as literal text.
// tellsweep-ok-file chatgpt-citation: the pattern and its examples name the markers on purpose
import { PROSE, proseOf, cut } from '../text.mjs';

const PAGE = /\.html?$/i, MDX = /\.mdx$/i;
// a page's scripts, blanked in place so offsets still match
const noScripts = (text) => text.replace(/<script\b[\s\S]*?(?:<\/script\s*>|$)/gi, (s) => s.replace(/[^\n]/g, ' '));
// attribute values that aren't text or a link (onclick, @click, x-data, data-*) can be code, so they are blanked too
const TEXT_ATTR = /(?:^|[\s"'])(?:href|src|cite|alt|title|content|placeholder|aria-label)\s*$/i;
const noCodeAttrs = (text) => text.replace(/=\s*(?:"[^"]*"|'[^']*')/g, (s, at) => (TEXT_ATTR.test(text.slice(Math.max(0, at - 30), at)) && !/^=\s*["']\s*javascript:/i.test(s) ? s : s.replace(/[^\n]/g, ' ')));

/* MDX with its code blanked: an import or export up to the blank line that ends it, and {expressions}. A bracket in a
   string can throw the count off, and then more is blanked: a marker is reported and left, never cut from code.
   {index=0} is part of a citation marker, not an expression. */
function noMdxCode(text) {
  let depth = 0, esm = false;
  return text.split('\n').map((line) => {
    if (!esm && !depth && /^(?:import|export)\b/.test(line)) esm = true;
    if (esm && !depth && !line.trim()) esm = false;
    let out = '';
    for (const part of line.split(/(\{index=\d+\}|[{}()[\]])/)) {
      const code = esm || depth > 0;
      if (part === '{' || (code && (part === '(' || part === '['))) depth++;
      else if (depth && (part === '}' || part === ')' || part === ']')) depth--;
      out += code || part === '{' ? ' '.repeat(part.length) : part;
    }
    return out;
  }).join('\n');
}

/* is the ?utm_source=chatgpt.com at this offset the end of a whole link? On its own ('?utm_source=chatgpt.com' in a
   robots.txt rule, a blocklist or a string) it is a value something matches on, and cutting it changes what matches */
function inLink(text, at) {
  let a = at;
  while (a > 0 && at - a < 2000 && !/[\s"'`<>*]/.test(text[a - 1])) a--;
  return /https?:\/\//i.test(text.slice(a, at));
}

const MARKER = /【\d+(?::\d+)?†[^】\n]{0,40}】|:contentReference\[oaicite:\d+\](?:\{index=\d+\})?|\boaicite:\d+\b|\b(?:cite|navlist|filecite)?turn\d+(?:search|view|news|file|image|product)\d+\b|[?&]utm_source=chatgpt\.com\b/g;

export default {
  id: 'chatgpt-citation',
  severity: 'P0',
  category: 'chat',
  since: '0.1.0',
  what: 'A ChatGPT citation marker pasted in with the text (【4†source】, :contentReference[oaicite:0], utm_source=chatgpt.com).',
  fix: 'Delete the marker. If it pointed at a real source, link the source itself.',
  files: /\.(?:md|mdx|markdown|txt|rst|adoc|html?|[cm]?[jt]sx?|py|json|ya?ml)$/i,
  // in a document, markers quoted as code are documentation; anywhere else they are debris
  check: (file) => [...(PROSE.test(file.path) ? proseOf(file.text) : file.text).matchAll(MARKER)].map((m) => ({ at: m.index, snippet: m[0] })),
  // debris: the marker goes, with the space before it; ?utm_source=chatgpt.com goes from the link, keeping other parameters
  // only in documents and pages. In code or data a marker can be a value the program needs: cutting it out of
  // url.includes('?utm_source=chatgpt.com') leaves includes(''), which is always true. There it is only reported
  remove(file, keep) {
    if (!PROSE.test(file.path) && !PAGE.test(file.path)) return { text: file.text, count: 0 };
    let read = PROSE.test(file.path) ? proseOf(file.text) : file.text;
    if (MDX.test(file.path)) read = noMdxCode(read);
    if (MDX.test(file.path) || PAGE.test(file.path)) read = noCodeAttrs(noScripts(read));
    const spans = [];
    for (const m of read.matchAll(MARKER)) {
      if (keep(m.index) || (/^[?&]/.test(m[0]) && !inLink(file.text, m.index))) continue;
      let a = m.index, b = a + m[0].length;
      if (m[0][0] === '?') { if (file.text[b] === '&') { a++; b++; } } // ?utm_source=chatgpt.com&x=1 becomes ?x=1
      else if (m[0][0] !== '&') while (a > 0 && /[ \t]/.test(file.text[a - 1])) a--; // the space before a marker
      spans.push([a, b]);
    }
    return cut(file.text, spans);
  },
};
