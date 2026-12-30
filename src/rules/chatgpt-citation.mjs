// Citation markers ChatGPT puts in its answers, which survive a copy and paste as literal text.
// tellsweep-ok-file chatgpt-citation: the pattern and its examples name the markers on purpose
import { PROSE, proseOf, cut } from '../text.mjs';

const PAGE = /\.html?$/i;
// a page's scripts, blanked in place so offsets still match
const noScripts = (text) => text.replace(/<script\b[\s\S]*?(?:<\/script\s*>|$)/gi, (s) => s.replace(/[^\n]/g, ' '));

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
    const read = PROSE.test(file.path) ? proseOf(file.text) : noScripts(file.text), spans = [];
    for (const m of read.matchAll(MARKER)) {
      if (keep(m.index)) continue;
      let a = m.index, b = a + m[0].length;
      if (m[0][0] === '?') { if (file.text[b] === '&') { a++; b++; } } // ?utm_source=chatgpt.com&x=1 becomes ?x=1
      else if (m[0][0] !== '&') while (a > 0 && /[ \t]/.test(file.text[a - 1])) a--; // the space before a marker
      spans.push([a, b]);
    }
    return cut(file.text, spans);
  },
};
