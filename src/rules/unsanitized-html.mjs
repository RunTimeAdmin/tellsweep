// Text put into the page as HTML with no sanitizer: React's dangerouslySetInnerHTML, Vue's v-html or Svelte's
// {@html}, fed a value rather than a fixed string. If that value ever holds what a user typed (a comment, a profile,
// a chatbot's answer, Markdown from a form) it can run script in every visitor's browser. A file that uses DOMPurify,
// sanitize-html, xss or a sanitize() of its own is left alone, as are JSON-LD blocks (JSON.stringify) and SVG icons.
import { NOT_APP, codeOf } from '../security.mjs';

const SANITIZED = /DOMPurify|dompurify|sanitize|purify|isomorphic-dompurify|\bxss\b|insane\(|escapeHtml|escape_html|he\.encode/i;
const SAFE_VALUE = /^(?:["'][^"']*["']|`[^`$]*`)$|JSON\.stringify\(|svg|icon|style|css|jsonLd|json_ld|structuredData|schema|script|highlight|katex|mermaid|prism|shiki|t\(|i18n|translate/i;
const CONSTANT = /^(?:[\w$]+\.)*[A-Z][A-Z0-9_]*$/; // MARK_SVG: the code's own markup

export default {
  id: 'unsanitized-html',
  severity: 'P2',
  category: 'security',
  since: '0.16.0',
  what: 'A value rendered as raw HTML (dangerouslySetInnerHTML, v-html, {@html}) in a file that never sanitizes it, or Django templates with autoescape off, so text a user wrote can run script in other visitors\' browsers (XSS).',
  fix: 'Render it as text, or pass it through DOMPurify.sanitize() (or sanitize-html on the server) first. Markdown from users needs a sanitizer after it is turned into HTML. In Django, take "autoescape": False out of TEMPLATES and mark the few safe values with |safe.',
  files: /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$|(?:^|\/)settings(?:\/\w+)?\.py$/i,
  check(file) {
    if (NOT_APP.test(file.path)) return [];
    // Django settings that turn HTML escaping off in every template (cloudflare/security-audit-skill, MIT, 0af7d42)
    if (/\.py$/i.test(file.path)) {
      const text = codeOf(file.path, file.text);
      if (!/\bTEMPLATES\b/.test(text)) return [];
      return [...text.matchAll(/['"]autoescape['"]\s*:\s*False\b/g)].map((m) => ({ at: m.index, snippet: m[0] }));
    }
    if (SANITIZED.test(file.text)) return [];
    const text = codeOf(file.path, file.text), out = [];
    const value = (v) => v.trim().replace(/^\(|\)$/g, '').trim();
    for (const m of text.matchAll(/dangerouslySetInnerHTML\s*=\s*\{\{\s*__html\s*:\s*([^}]+?)\s*\}\}/g)) {
      if (!SAFE_VALUE.test(value(m[1])) && !CONSTANT.test(value(m[1]))) out.push({ at: m.index, snippet: m[0].slice(0, 80) });
    }
    for (const m of text.matchAll(/\bv-html\s*=\s*"([^"]+)"/g)) {
      if (!SAFE_VALUE.test(value(m[1]))) out.push({ at: m.index, snippet: m[0].slice(0, 80) });
    }
    for (const m of text.matchAll(/\{@html\s+([^}]+)\}/g)) {
      if (!SAFE_VALUE.test(value(m[1]))) out.push({ at: m.index, snippet: m[0].slice(0, 80) });
    }
    return out;
  },
};
