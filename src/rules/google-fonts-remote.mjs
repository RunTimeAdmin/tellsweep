// A page or stylesheet that loads fonts from Google's servers (fonts.googleapis.com, fonts.gstatic.com). Each visitor's
// browser then sends its IP address to Google before any consent banner has run. In January 2022 the Munich Regional
// Court (LG München I, 3 O 17493/20) awarded a visitor 100 euros for it under the GDPR, and a wave of demand letters
// followed. Self-hosting the same font files ends the transfer.
// Left alone: next/font/google and @fontsource packages (both put the files on your own server at build time), a
// Content-Security-Policy that only allows the domains, and comments.
import { NOT_APP, uncommented } from '../compliance.mjs';

const GOOGLE = /\b(?:fonts\.googleapis\.com|fonts\.gstatic\.com)\b/gi;
const WEBFONT = /\bWebFont\.load\s*\(\s*\{[^}]*?\bgoogle\s*:/g;
// a line that only lists the domain in a policy, so nothing is loaded from it
const POLICY = /Content-Security-Policy|\b(?:font|style|default|connect|img|script)-src\b|\bpreload-list\b/i;

export default {
  id: 'google-fonts-remote',
  severity: 'P2',
  category: 'compliance',
  since: '0.26.0',
  what: 'Fonts loaded from Google\'s servers (fonts.googleapis.com or fonts.gstatic.com), so every visitor\'s IP address goes to Google before they consent. A German court fined a site for this under the GDPR in 2022.',
  fix: 'Self-host the font files: download them (google-webfonts-helper, or the @fontsource packages) and serve them from your own domain, or use next/font/google, which does that at build time. Then remove the preconnect to fonts.gstatic.com too.',
  files: /\.(?:html?|css|scss|sass|less|[cm]?[jt]sx?|vue|svelte|astro|php|erb|hbs|ejs|njk|liquid|twig)$/i,
  check(file) {
    if (NOT_APP.test(file.path)) return [];
    if (!/fonts\.g(?:oogleapis|static)\.com|WebFont\.load/i.test(file.text)) return [];
    const text = uncommented(file.path, file.text);
    for (const re of [GOOGLE, WEBFONT]) {
      for (const m of text.matchAll(re)) {
        const start = text.lastIndexOf('\n', m.index) + 1, end = text.indexOf('\n', m.index);
        const line = text.slice(start, end < 0 ? text.length : end);
        if (POLICY.test(line)) continue;
        return [{ at: m.index, snippet: line.trim().slice(0, 160) }]; // once a file: the fix is the same for every link
      }
    }
    return [];
  },
};
