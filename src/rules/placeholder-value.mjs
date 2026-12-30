// A value that was never filled in: the model wrote "YOUR_API_KEY" and nobody replaced it. Example and test files
// tellsweep-ok-file placeholder-value: the examples name placeholders on purpose
// are skipped, since that is where such values belong (.env.example, fixtures). The patterns are adapted from
// KarpeSlop's PLACEHOLDER_VALUE_PATTERNS (MIT).
import { CODE, XCODE_TEST, inDocComment, commentsOf } from '../text.mjs';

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
const EXAMPLE_PATH = /(?:^|\/)(?:examples?|samples?|templates?|tests?|__tests__|spec|fixtures?|mocks?|docs?)\/|\.(?:example|sample|template|dist|tpl)(?:\.|$)|(?:^|\/)(?:example|sample|template)\.env$|[._-](?:tests?|spec|example|sample)\.[\w]+$|(?:^|\/)(?:tests?\.rs|test_[^/]+\.py)$/i;
// quoted strings in code; `key = value` and `key: value` lines in config
// (up to 2,000 characters, so that a long message holding a quoted "<your id>" is read as one string)
const STRING = /(["'`])((?:(?!\1)[^\\\n]|\\.){3,2000})\1/g;
const LITERAL = /^\s*(["'`])(?:(?!\1)[^\\\n]|\\.)*\1/;
// A placeholder in a list of three or more strings, next to another placeholder, is a deny list: the values a secret
// scanner or a redactor treats as not real ('YOUR_PASSWORD', 'CHANGEME', 'CHANGE_ME'). gstack's had 6. One
// placeholder among ordinary arguments (connect("YOUR_API_KEY", "us-east-1", "prod")) is still reported.
const unquote = (lit) => lit.trim().slice(1, -1).trim();
const LIST_NAME = /(?:placeholder|insecure|weak|unsafe|forbidden|disallowed|banned|den(?:y|ied)|block(?:ed|list)?|invalid)\w*["']?\s*(?::\s*[^=\n]{1,40}=|[:=])\s*(?:new\s+Set\()?\s*[[{(]\s*$/i;
function inDenyList(text, at, length) {
  const items = [];
  let open = at;
  for (let i = at + length; items.length < 40;) { // forwards
    const m = /^\s*,\s*/.exec(text.slice(i, i + 400)); if (!m) break;
    const lit = LITERAL.exec(text.slice(i + m[0].length, i + m[0].length + 2100)); if (!lit) break;
    items.push(unquote(lit[0])); i += m[0].length + lit[0].length;
  }
  for (let i = at; items.length < 80;) { // backwards: the text before ends in a string and a comma
    const m = /(["'`])((?:(?!\1)[^\\\n]|\\.)*)\1\s*,\s*$/.exec(text.slice(Math.max(0, i - 2100), i)); if (!m) break;
    items.push(m[2].trim()); i -= m[0].length; open = i;
  }
  // next to an empty string ({"", "change_me"}), or in a list named for what it refuses: the values that count as not
  // set. An argument list with an empty string in it is neither
  const before = text.slice(Math.max(0, open - 200), open);
  if (LIST_NAME.test(before)) return true;
  if (items.includes('') && /(?:[[{]|\bin\s*\()\s*$/.test(before)) return true;
  return items.length >= 2 && items.some((v) => VALUE.some((re) => re.test(v)));
}
// What the code around a placeholder does with it. The code that looks for a placeholder, swaps one for the real value or
// shows one to a person is not a value someone forgot. `before` and `after` are the rest of the string's own line.
const USES = [
  /placeholder\w*["'\]]?\s*(?::\s*[^=\n"'`]{1,30}=|[:=])\s*\{?\s*[fr]?$/i, // <input placeholder="sk-...">, TOKEN_PLACEHOLDER = "..."
  /(?:[!=]==?|\[\[?\s[^\]\n]*\s=)\s*$/, // key === "...", [ "$KEY" = "..." ]
  /\.(?:includes|startsWith|endsWith|indexOf|contains|equals|startswith|endswith|has_prefix|HasPrefix)\(\s*$/,
  /\w*(?:replace|gsub)\w*(?:\(\s*|\s+)$/i, // url.replace('REPLACEME', id), replace_placeholder "<YOUR_NAME>" "$name"
  /(?:^|[|;&(]|\bif\s|!\s)\s*(?:grep|sed)\s[^|;&\n]*$/,
  /-(?:not)?(?:match|like|eq|ne|contains)\s*$/i, // PowerShell: $text -match "YOUR_CLIENT_ID"
  /(?:^|[;&|{]|\b(?:then|else|do)\s)\s*(?:echo|printf)\s+(?:-\w+\s+)*$|\b(?:print|e?println!?|console\.\w+)\(\s*[fr]?$/, // help text
];
const COMPARED = /^(?:\s*[!=]==?|\.equals(?:IgnoreCase)?\()/; // "changeme" === key, "changeme".equals(key)
// the text of an error, on one line or joined over a few: throw new Error("set it, e.g. " + "db://user:pass@host/name")
const ERROR_TEXT = /\b(?:new\s+\w*(?:Error|Exception)|raise\s+\w+|panic!?|fmt\.Errorf|errors\.New)\(\s*(?:[fr]?(?:"(?:[^"\\\n]|\\.){0,300}"|'(?:[^'\\\n]|\\.){0,300}'|`(?:[^`\\\n]|\\.){0,300}`)\s*(?:\+\s*)?){0,8}[fr]?$/;
function usedNotSet(text, at, length) {
  const a = text.lastIndexOf('\n', at - 1) + 1, end = text.indexOf('\n', at + length);
  const before = text.slice(Math.max(a, at - 500), at), after = text.slice(at + length, end < 0 ? text.length : Math.min(end, at + length + 20));
  return COMPARED.test(after) || ERROR_TEXT.test(text.slice(Math.max(0, at - 800), at)) || USES.some((re) => re.test(before));
}
// A URL that isn't waiting for a value: on a domain reserved for documentation and tests (RFC 2606), the superuser and
// password every tutorial's local database has, or Alembic's own template line, which env.py replaces.
const NOT_WAITING = [
  /\b(?:https?|ftp):\/\/[^\s@/]+@(?:[\w-]+\.)*example\.(?:com|org|net)(?![\w.-])/i,
  /:\/\/[^\s@/]+@(?:[\w-]+\.)+(?:test|invalid|example)(?![\w.-])/i,
  /:\/\/(?:postgres|root|mysql):[^\s@/]+@(?:localhost|127\.0\.0\.1)(?![\w.-])/i,
  /^driver:\/\/user:pass@localhost\//,
  /\b(?:such as|for example|e\.g\.),?\s+\S*(?:[@.]|:\/\/)your[-_]?\w+/i, // "Create a mailbox such as info@yourdomain.com."
];
// a file that is a test whatever its name: it imports a test runner
const TEST_RUNNER = /(?:\bfrom\s*|\brequire\(\s*)["'](?:node:test|vitest|@jest\/globals|@playwright\/test|mocha|chai)["']|^(?:import|from)\s+(?:pytest|unittest)\b/m;
const RUST_TESTS = /#\[cfg\(test\)\]\s*(?:#\[[^\]\n]*\]\s*){0,10}(?:pub(?:\([^)\n]*\))?\s+)?mod\s+\w+\s*\{/;
/* where a Python file's docstrings are: triple-quoted strings that open a line */
function docstrings(text) {
  const out = [];
  let line = 0; // where the current line starts
  for (let i = 0; i < text.length;) {
    const c = text[i];
    if (c === '\n') { line = ++i; continue; }
    if (c === '#') { const e = text.indexOf('\n', i); if (e < 0) break; i = e; continue; }
    if (c !== '"' && c !== "'") { i++; continue; }
    if (text[i + 1] === c && text[i + 2] === c) {
      const e = text.indexOf(c.repeat(3), i + 3), end = e < 0 ? text.length : e + 3;
      if (i - line < 200 && /^\s*[rRuU]?$/.test(text.slice(line, i))) out.push([i, end]);
      line = i = end; continue;
    }
    let j = i + 1;
    while (j < text.length && text[j] !== c && text[j] !== '\n') j += text[j] === '\\' ? 2 : 1;
    i = j + 1;
  }
  return out;
}
/* the parts of a code file that hold no live value: comments, docstrings and Rust's test modules */
function notLive(file) {
  const spans = commentsOf(file.path, file.text).map((c) => [c.at, c.at + c.text.length]);
  if (/\.pyi?$/i.test(file.path)) spans.push(...docstrings(file.text));
  if (/\.rs$/i.test(file.path)) { const m = RUST_TESTS.exec(file.text); if (m) spans.push([m.index, file.text.length]); }
  return spans;
}
const SETTING = /^[ \t]*(?:export[ \t]+)?["']?[\w.-]+["']?[ \t]*[:=][ \t]*["']?([^"'#\n]{3,200}?)["']?,?[ \t]*(?:#.*)?$/gm;

// A placeholder in a comment is not reported: it shows how to set a value ("# export API_KEY="your-key"") or documents
// one's shape, as OkHttp's KDoc tables do. Nothing reads it.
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
    let dead = null; // worked out only when a file has a placeholder: almost none do
    for (const m of file.text.matchAll(config ? SETTING : STRING)) {
      const value = (config ? m[1] : m[2]).trim();
      // the value first: the context checks read thousands of characters around a string, and almost no string is
      // a placeholder
      if (!VALUE.some((re) => re.test(value))) continue;
      if (NOT_WAITING.some((re) => re.test(value))) continue;
      if (config) {
        // text for people, and an OpenAPI example
        if (/^\s*(?:export\s+)?["']?(?:[\w.-]*placeholder|examples?)["']?\s*[:=]/i.test(m[0])) continue;
      } else {
        dead ??= TEST_RUNNER.test(file.text) ? [[0, file.text.length]] : notLive(file);
        if (dead.some(([a, b]) => m.index >= a && m.index < b) || inDocComment(file.text, m.index)) continue;
        if (usedNotSet(file.text, m.index, m[0].length) || inDenyList(file.text, m.index, m[0].length)) continue;
      }
      out.push({ at: m.index, snippet: m[0].trim() });
    }
    return out;
  },
};
