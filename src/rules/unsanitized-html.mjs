// Text put into the page as HTML with no sanitizer: React's dangerouslySetInnerHTML, Vue's v-html or Svelte's
// {@html}, fed a value rather than a fixed string. If that value ever holds what a user typed (a comment, a profile,
// a chatbot's answer, Markdown from a form) it can run script in every visitor's browser. A file that uses DOMPurify,
// sanitize-html, xss or a sanitize() of its own is left alone, as are JSON-LD blocks (JSON.stringify) and SVG icons.
// Since 0.18.0 also: HTML sent from the server with request input pasted in (res.send(`<h1>${req.query.q}</h1>`),
// a Flask f-string or render_template_string), and innerHTML or document.write fed the page's own URL
// (location.search, location.hash, URLSearchParams), which is the classic reflected and DOM XSS.
import { NOT_APP, codeOf, requestInput } from '../security.mjs';

const SANITIZED = /DOMPurify|dompurify|sanitize|purify|isomorphic-dompurify|\bxss\b|insane\(|escapeHtml|escape_html|he\.encode/i;
const SAFE_VALUE = /^(?:["'][^"']*["']|`[^`$]*`)$|JSON\.stringify\(|svg|icon|style|css|jsonLd|json_ld|structuredData|schema|script|highlight|katex|mermaid|prism|shiki|t\(|i18n|translate/i;
const CONSTANT = /^(?:[\w$]+\.)*[A-Z][A-Z0-9_]*$/; // MARK_SVG: the code's own markup

/* HTML the server sends back with request input pasted in: reflected XSS */
function reflected(text, py) {
  const input = requestInput(text), out = [];
  const sinks = py
    ? /\breturn\s+(f"[^"\n]*<[^"\n]*"|f'[^'\n]*<[^'\n]*')|render_template_string\(\s*([^)\n]+)|HttpResponse\(\s*(f"[^"\n]*<[^"\n]*"|f'[^'\n]*<[^'\n]*')|HTMLResponse\(\s*(?:content\s*=\s*)?(f"[^"\n]*<[^"\n]*"|f'[^'\n]*<[^'\n]*')/g
    : /\b(?:res|response|reply)\.(?:send|write|end)\(\s*(`[^`]*<[^`]*`|["'][^"'\n]*<[^"'\n]*["']\s*\+[^;\n]+)|\bc\.html\(\s*(`[^`]*`)/g;
  for (const m of text.matchAll(sinks)) {
    const s = m.slice(1).find(Boolean) || '';
    const parts = py ? [...s.matchAll(/\{([^{}]+)\}/g)].map((p) => p[1]) : [...s.matchAll(/\$\{([^}]+)\}/g)].map((p) => p[1]).concat(s.split(/\+/).slice(1));
    if (/render_template_string/.test(m[0]) && input.re.test(s)) { out.push({ at: m.index, snippet: m[0].slice(0, 80) }); continue; }
    if (parts.some((p) => input.re.test(p) && !/escape|encode|sanitize|JSON\.stringify|Number\(|parseInt/.test(p))) out.push({ at: m.index, snippet: m[0].replace(/\s+/g, ' ').slice(0, 80) });
  }
  return out;
}

export default {
  id: 'unsanitized-html',
  severity: 'P2',
  category: 'security',
  since: '0.16.0',
  what: 'A value rendered as raw HTML (dangerouslySetInnerHTML, v-html, {@html}) in a file that never sanitizes it, HTML sent from the server with request input pasted in, innerHTML fed the page URL, or Django templates with autoescape off, so text a user wrote can run script in other visitors\' browsers (XSS).',
  fix: 'Render it as text, or pass it through DOMPurify.sanitize() (or sanitize-html on the server) first. Markdown from users needs a sanitizer after it is turned into HTML. In Django, take "autoescape": False out of TEMPLATES and mark the few safe values with |safe.',
  files: /\.(?:[cm]?[jt]sx?|vue|svelte|astro|py)$/i,
  check(file) {
    if (NOT_APP.test(file.path)) return [];
    // Django settings that turn HTML escaping off in every template (cloudflare/security-audit-skill, MIT, 0af7d42)
    if (/\.py$/i.test(file.path)) {
      const text = codeOf(file.path, file.text);
      const out = /\bTEMPLATES\b/.test(text) ? [...text.matchAll(/['"]autoescape['"]\s*:\s*False\b/g)].map((m) => ({ at: m.index, snippet: m[0] })) : [];
      return SANITIZED.test(file.text) || /\bescape\(|markupsafe|bleach/.test(text) ? out : out.concat(reflected(text, true));
    }
    if (SANITIZED.test(file.text)) return [];
    const text = codeOf(file.path, file.text), out = reflected(text, false);
    for (const m of text.matchAll(/\.(?:innerHTML|outerHTML)\s*\+?=\s*([^;\n]+)|\b(?:document\.write(?:ln)?|insertAdjacentHTML)\(([^;\n]+)/g)) {
      if (/location\.(?:search|hash|href)|URLSearchParams|searchParams\.get|document\.URL|document\.referrer|window\.name/.test(m[1] || m[2])) out.push({ at: m.index, snippet: m[0].slice(0, 80) });
    }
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
