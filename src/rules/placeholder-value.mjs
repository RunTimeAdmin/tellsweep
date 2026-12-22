// A value that was never filled in: the model wrote "YOUR_API_KEY" and nobody replaced it. Example and test files
// tellsweep-ok-file placeholder-value: the examples name placeholders on purpose
// are skipped, since that is where such values belong (.env.example, fixtures). The patterns are adapted from
// KarpeSlop's PLACEHOLDER_VALUE_PATTERNS (MIT).
import { CODE, XCODE_TEST, inDocComment } from '../text.mjs';

const VALUE = [
  /^<\s*your[\s_-][^>]+>$/i,
  /^<\s*[A-Z][A-Z0-9_-]*(?:KEY|TOKEN|SECRET|PASSWORD|ID|URL)\s*>$/,
  /^(?:bearer|basic|token)\s+(?:<[^>]+>|your[_-][\w-]+|x{3,}|\.{3})$/i,
  /^your[_-](?:[\w-]*[_-])?(?:api[_-]?key|key|token|secret|password|passwd|url|uri|endpoint|id|domain|project|bucket|account|client|dsn|webhook)(?:[_-]here)?$/i,
  /^(?:insert|replace|put|enter|paste|add)[_-](?:with[_-])?(?:your|the)[_-][\w-]+$/i,
  /^(?:insert|replace|put|enter|paste|add)[_-](?:[a-z0-9]+[_-])*(?:api[_-]?key|key|token|secret|password|id|url)[_-]here$/i,
  /^(?:sk|pk|rk|ghp|xox[abp])[-_]?(?:x{6,}|\.{3,}|\*{6,})/i,
  /^(?:sk|pk|rk)[-_](?:test|live)[-_](?:your|my)[_-]/i,
  /[_-]your[_-][\w-]*[_-]here$/i,
  /^(?:changeme|change[_-]me|replace[_-]?me)$/i,
  /:\/\/[\w.%-]+:(?:password|pass|secret|changeme|pwd)@/i,
  /[@.]your[-_]?(?:domain|company|app|project|site|org)\.(?:com|org|net|io|co|dev|app)\b/i,
  /^[a-z]+:\/\/your[-_][\w-]*\./i,
];
const CONFIG = /\.(?:json|ya?ml|toml|ini|cfg|conf|env|properties)$|(?:^|\/)\.env$/i;
const EXAMPLE_PATH = /(?:^|\/)(?:examples?|samples?|templates?|tests?|__tests__|spec|fixtures?|mocks?|docs?)\/|\.(?:example|sample|template|dist|tpl)(?:\.|$)|[._-](?:test|spec|example|sample)\.[\w]+$/i;
// quoted strings in code; `key = value` and `key: value` lines in config
// (up to 2,000 characters, so that a long message holding a quoted "<your id>" is read as one string)
const STRING = /(["'`])((?:(?!\1)[^\\\n]|\\.){3,2000})\1/g;
const LITERAL = /^\s*(["'`])(?:(?!\1)[^\\\n]|\\.)*\1/;
// A placeholder in a list of three or more strings, next to another placeholder, is a deny list: the values a secret
// scanner or a redactor treats as not real ('YOUR_PASSWORD', 'CHANGEME', 'CHANGE_ME'). gstack's had 6. One
// placeholder among ordinary arguments (connect("YOUR_API_KEY", "us-east-1", "prod")) is still reported.
const unquote = (lit) => lit.trim().slice(1, -1).trim();
function inDenyList(text, at, length) {
  const items = [];
  for (let i = at + length; items.length < 40;) { // forwards
    const m = /^\s*,\s*/.exec(text.slice(i, i + 400)); if (!m) break;
    const lit = LITERAL.exec(text.slice(i + m[0].length, i + m[0].length + 2100)); if (!lit) break;
    items.push(unquote(lit[0])); i += m[0].length + lit[0].length;
  }
  for (let i = at; items.length < 80;) { // backwards: the text before ends in a string and a comma
    const m = /(["'`])((?:(?!\1)[^\\\n]|\\.)*)\1\s*,\s*$/.exec(text.slice(Math.max(0, i - 2100), i)); if (!m) break;
    items.push(m[2].trim()); i -= m[0].length;
  }
  return items.length >= 2 && items.some((v) => VALUE.some((re) => re.test(v)));
}
// a quoted value in a comment that is a sentence, not a line of code ("docs are full of "Bearer <token>"")
function inProseComment(text, at) {
  const a = text.lastIndexOf('\n', at - 1) + 1;
  const m = /^\s*(?:\/\/+|#+|\*)\s*/.exec(text.slice(a, at));
  return Boolean(m) && !/[=:]/.test(text.slice(a + m[0].length, at));
}
const SETTING = /^[ \t]*(?:export[ \t]+)?["']?[\w.-]+["']?[ \t]*[:=][ \t]*["']?([^"'#\n]{3,200}?)["']?,?[ \t]*(?:#.*)?$/gm;

// A line inside a doc comment (OkHttp's KDoc: " * | `http://username:password@host/` |") shows a value's shape. A
// commented-out line of code ("// const key = 'YOUR_API_KEY'") still counts.
export default {
  id: 'placeholder-value',
  severity: 'P1',
  category: 'code',
  since: '0.1.0',
  what: 'A placeholder value that was never filled in ("YOUR_API_KEY", "<your-token>", "postgres://user:password@...", "changeme").',
  fix: 'Read the real value from configuration or an environment variable, and keep the placeholder in an .example file.',
  files: new RegExp(`${CODE.source}|${CONFIG.source}`, 'i'),
  dotfiles: true,
  check(file) {
    if (EXAMPLE_PATH.test(file.path) || XCODE_TEST.test(file.path)) return [];
    const out = [], config = CONFIG.test(file.path);
    for (const m of file.text.matchAll(config ? SETTING : STRING)) {
      const value = (config ? m[1] : m[2]).trim();
      // the value first: the context checks read thousands of characters around a string, and almost no string is
      // a placeholder
      if (!VALUE.some((re) => re.test(value))) continue;
      if (!config && (inDocComment(file.text, m.index) || inDenyList(file.text, m.index, m[0].length) || inProseComment(file.text, m.index))) continue;
      out.push({ at: m.index, snippet: m[0].trim() });
    }
    return out;
  },
};
