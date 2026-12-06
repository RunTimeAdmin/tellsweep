// Citation markers ChatGPT puts in its answers, which survive a copy and paste as literal text.
// tellsweep-ok-file chatgpt-citation: the pattern and its examples name the markers on purpose
import { PROSE, proseOf } from '../text.mjs';

const MARKER = /【\d+(?::\d+)?†[^】\n]{0,40}】|:contentReference\[oaicite:\d+\](?:\{index=\d+\})?|\boaicite:\d+\b|\b(?:cite|navlist|filecite)?turn\d+(?:search|view|news|file|image|product)\d+\b|[?&]utm_source=chatgpt\.com\b/g;

export default {
  id: 'chatgpt-citation',
  severity: 'P0',
  what: 'A ChatGPT citation marker pasted in with the text (【4†source】, :contentReference[oaicite:0], utm_source=chatgpt.com).',
  fix: 'Delete the marker. If it pointed at a real source, link the source itself.',
  files: /\.(?:md|mdx|markdown|txt|rst|adoc|html?|[cm]?[jt]sx?|py|json|ya?ml)$/i,
  // in a document, markers quoted as code are documentation; anywhere else they are debris
  check: (file) => [...(PROSE.test(file.path) ? proseOf(file.text) : file.text).matchAll(MARKER)].map((m) => ({ at: m.index, snippet: m[0] })),
};
