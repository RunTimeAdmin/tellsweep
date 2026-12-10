// Helpers the security rules share (src/rules/ with category 'security'). These rules are off unless asked for,
// with --preset security or by name in .tellsweeprc.json: they look for holes in an app, not for signs that AI wrote
// it, and a team's CI should not start failing on them after an upgrade.
import { commentsOf } from './text.mjs';

// tests, fixtures, examples and docs show insecure code on purpose
export const NOT_APP = /(?:^|\/)(?:tests?|__tests__|__mocks__|spec|specs|e2e|testing|fixtures?|testdata|mocks?|examples?|samples?|demos?|docs?|benchmarks?|vendor|third[_-]party|node_modules|dist|build|out|\.next|coverage)\/|[._-](?:test|spec|stories)\.[a-z]+$|(?:^|\/)(?:test_[^/]+|[^/]+_test|conftest)\.py$|_test\.(?:go|rs)$|\.d\.ts$/i;

export const JS = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/i;
export const PY = /\.py$/i;

const blank = (s) => s.replace(/[^\n]/g, ' ');

/* the text with comments blanked, so a rule does not fire on code that was commented out or explained */
export function codeOf(path, text) {
  let out = text;
  for (const c of commentsOf(path, text)) out = out.slice(0, c.at) + blank(c.text) + out.slice(c.at + c.text.length);
  return out;
}

/* the text from an opening bracket to its partner, strings skipped; null when it never closes */
export function balanced(text, open) {
  const pair = { '(': ')', '{': '}', '[': ']' }[text[open]];
  let depth = 0;
  for (let i = open; i < text.length && i < open + 4000; i++) {
    const c = text[i];
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < text.length && text[j] !== c) j += text[j] === '\\' ? 2 : 1;
      i = j; continue;
    }
    if (c === text[open]) depth++;
    else if (c === pair && --depth === 0) return text.slice(open, i + 1);
  }
  return null;
}

/* each call of a function whose name matches `name` (a regex source), as { at, args } with args the text in the
   parentheses, brackets included */
export function calls(text, name) {
  const out = [];
  for (const m of text.matchAll(new RegExp(`(?<![\\w$.])(?:${name})\\s*\\(`, 'g'))) {
    // a definition (def set_cookie(...), function cors(...)) is not a call
    if (/(?:\bdef|\bfunction|\bfunc|\bfn)\s+[\w$.]*$/.test(text.slice(Math.max(0, m.index - 40), m.index + m[0].length - 1).replace(/\s*\($/, ''))) continue;
    const args = balanced(text, m.index + m[0].length - 1);
    if (args) out.push({ at: m.index, head: m[0], args });
  }
  return out;
}

/* the text with the insides of plain string literals blanked; template interpolations (${...}) and Python f-string
   fields ({...}) stay, since that is code */
export function stringsBlanked(text) {
  let out = '', i = 0;
  while (i < text.length) {
    const c = text[i];
    if ((c === '"' || c === "'") && text.startsWith(c.repeat(3), i)) { // a Python triple-quoted string
      const fstr = /[fF][rR]?$/.test(text.slice(Math.max(0, i - 2), i)), end = text.indexOf(c.repeat(3), i + 3), stop = end < 0 ? text.length : end + 3;
      const body = text.slice(i, stop);
      out += fstr ? body.replace(/\{\{|\}\}|[^{}]+(?=\{)|(?<=\})[^{}]+/g, (s) => (s === '{{' || s === '}}' ? '  ' : blank(s))) : blank(body);
      i = stop; continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      const fstr = c !== '`' && /[fF]$/.test(text.slice(Math.max(0, i - 1), i)) && !/\w[fF]$/.test(text.slice(Math.max(0, i - 2), i));
      let j = i + 1, piece = c;
      while (j < text.length && text[j] !== c && text[j] !== '\n') {
        if (text[j] === '\\') { piece += '  '; j += 2; continue; }
        if (c === '`' && text.startsWith('${', j)) { const b = balanced(text, j + 1); if (b) { piece += '$' + b; j += 1 + b.length; continue; } }
        if (fstr && text[j] === '{' && text[j + 1] !== '{') { const b = balanced(text, j); if (b) { piece += b; j += b.length; continue; } }
        piece += ' '; j++;
      }
      out += piece + (text[j] ?? ''); i = j + 1; continue;
    }
    out += c; i++;
  }
  return out;
}

/* a Django base settings file (settings/base.py, common.py, defaults.py) in a folder that has other settings files
   to override it: production.py, prod.py, config.py, or a .example of one. Its SECRET_KEY and ALLOWED_HOSTS are
   defaults that the deployed settings replace, so the rules that read them leave it alone. */
export function djangoBaseSettings(path, ctx) {
  const m = /^(.*\/)?(?:base|common|defaults?|default_settings)\.py$/i.exec(path);
  if (!m) return false;
  const dir = m[1] || '';
  // the whole tree when the walk kept it (it lists files no rule reads, such as config.py.prod.example)
  return (ctx?.files?.tree || ctx?.files || []).some((f) => f.path !== path && f.path.startsWith(dir) && !f.path.slice(dir.length).includes('/')
    && /^(?:prod|production|live|deploy|config|settings_prod)[\w.-]*$/i.test(f.path.slice(dir.length)));
}
