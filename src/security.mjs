// Helpers the security rules share (src/rules/ with category 'security'). These rules are off unless asked for,
// with --preset security or by name in .tellsweeprc.json: they look for holes in an app, not for signs that AI wrote
// it, and a team's CI should not start failing on them after an upgrade.
import { commentsOf } from './text.mjs';

// tests, fixtures, examples and docs show insecure code on purpose
export const NOT_APP = /(?:^|\/)(?:tests?|__tests__|__mocks__|spec|specs|e2e|testing|fixtures?|testdata|mocks?|examples?|samples?|demos?|docs?|benchmarks?|vendor|third[_-]party|node_modules|dist|build|out|\.next|coverage)\/|[._-](?:test|spec|stories)\.[a-z]+$|(?:^|\/)(?:test_[^/]+|[^/]+_test|conftest)\.py$|_test\.(?:go|rs)$|\.d\.ts$/i;

export const JS = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/i;
export const PY = /\.py$/i;

// a sign of a sign-in check in a route's file (ai-route-no-auth, vercel-cron-unauthenticated). "auth" but not author,
// authority or authentic; the name of a vendor's sign-in helper; a shared secret or signature (cron jobs, webhooks); a
// captcha
export const CHECK = /auth(?!ority|orit|entic(?!at)|or(?!i[sz]))|session|jwt|getUser|getClaims|current_?user|req(?:uest)?\.user|clerk|cookies|login_required|Depends\(|passport|password|passcode|captcha|turnstile|arcjet|signature|svix|(?:cron|webhook|internal|shared|api)_?secret|x-api-key|guard|\b(?:require|ensure|assert|check|with|validate|verify)_?(?:user|login|admin|access|member|token|key|request)/i;
// a call out to another API (a model, say) names Authorization too, and so do CORS header lists: neither checks anyone
export const OUTBOUND = /['"]?Authorization['"]?\s*:\s*(?:[`'"]\s*(?:Bearer|Key|Token)\b|f['"]Bearer)[^\n]*|['"`]Access-Control-Allow-Headers['"`][^\n]*(?:\n\s*['"`][^\n]*)?|\ballow(?:ed)?_?headers\b[^\n]*/gi;

const blank = (s) => s.replace(/[^\n]/g, ' ');

/* the text with comments blanked, so a rule does not fire on code that was commented out or explained */
// About 25 security rules ask for the same file's code, so the last answer for each path is kept (a later call with
// other text for the path works it out again). The cache is emptied past CODE_CACHE paths, to stay small in a long run.
const codeCache = new Map(), CODE_CACHE = 5000;
export function codeOf(path, text) {
  const hit = codeCache.get(path);
  if (hit && hit.text === text) return hit.code;
  // one pass: commentsOf gives the comments in order, without overlaps
  const parts = [];
  let last = 0;
  for (const c of commentsOf(path, text)) { parts.push(text.slice(last, c.at), blank(c.text)); last = c.at + c.text.length; }
  parts.push(text.slice(last));
  const code = parts.join('');
  if (codeCache.size >= CODE_CACHE) codeCache.clear();
  codeCache.set(path, { text, code });
  return code;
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
    // text: the call as written, name and arguments, for a snippet
    if (args) out.push({ at: m.index, head: m[0], args, text: m[0].replace(/\s*\($/, '') + args });
  }
  return out;
}

/* a call's text for a snippet, with each long, space-free string literal shown as "…": a rule that quotes a call
   because of what it passes (a secret to a logger, a signing key to jwt.sign) shouldn't print the value itself.
   Short strings, ones with spaces ("token set:", "Request failed") and environment variable names (OPENAI_API_KEY)
   stay, since they say what the call is. */
export const literalsMasked = (text) => text.replace(/(["'`])([^\s"'`\\$]{8,})\1/g, (s, q, body) => (/^[A-Z][A-Z0-9_]*$/.test(body) ? s : `${q}…${q}`));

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
      // a template literal runs across lines; its line breaks are kept, so offsets and line numbers still match
      while (j < text.length && text[j] !== c && (c === '`' || text[j] !== '\n')) {
        if (text[j] === '\\') { piece += '  '; j += 2; continue; }
        // an interpolation is code, but the strings inside it are still strings: `${ok ? "an API key" : ""}`
        if (c === '`' && text.startsWith('${', j)) { const b = balanced(text, j + 1); if (b) { piece += '$' + stringsBlanked(b); j += 1 + b.length; continue; } }
        if (fstr && text[j] === '{' && text[j + 1] !== '{') { const b = balanced(text, j); if (b) { piece += stringsBlanked(b); j += b.length; continue; } }
        piece += text[j] === '\n' ? '\n' : ' '; j++;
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

// what a request handler reads straight from the client: the body, query or route params, a form
const REQ_SOURCE = String.raw`req\.(?:body|query|params)|request\.(?:body|query|query_params|form|args|values|data|json|get_json|POST|GET)|ctx\.request\.(?:body|query)|ctx\.(?:query|params)|c\.req\.(?:json|query|param)|formData\.get|searchParams\.get|\$_(?:POST|GET|REQUEST)`;
const REQ_WHOLE = String.raw`(?:await\s+)?(?:req\.body|req\.query|req\.json\(\)|request\.json\(\)|request\.get_json\(\)|request\.body|request\.form|request\.data|request\.POST|ctx\.request\.body|c\.req\.json\(\)|await\s+request\.formData\(\))`;

// a lookup into a collection: .find(...), .filter(...)[0], CONSTANT[key], map.get(key)
const LOOKUP = /^(?:await\s+)?(?:[\w$]+\.)*[\w$]+(?:\.(?:find|findLast|filter)\s*\(|\.get\s*\(|\s*\[)/;

/* where a file reads client input: a regex that matches an expression built from it. Names destructured or assigned
   from the request (const { amount } = req.body; data = request.get_json()) count, as data.x, data['x'] and bare
   destructured names do. With { chosenFromServer: true }, a value the client only picks out of the server's own data
   does not carry the taint on: a lookup (PLANS.find((p) => p.id === plan), PRICES[id], prices.get(id)), or one of two
   values chosen by a client flag (annual ? annualPrice : monthlyPrice). Right for an amount, wrong for a role. */
export function requestInput(text, { chosenFromServer = false } = {}) {
  const names = new Set(), holders = new Set(['body']);
  for (const m of text.matchAll(new RegExp(String.raw`(?:const|let|var)\s*\{([^}]{1,400})\}\s*(?::[^=]{1,80})?=\s*${REQ_WHOLE}`, 'g'))) {
    for (const part of m[1].split(',')) {
      const n = /(?:^|:)\s*([A-Za-z_$][\w$]*)\s*(?:=.*)?$/.exec(part.trim());
      if (n && n[1] !== '...') names.add(n[1].replace(/^\.\.\./, ''));
    }
  }
  for (const m of text.matchAll(new RegExp(String.raw`(?:(?:const|let|var)\s+|^[ \t]*)([A-Za-z_$][\w$]*)\s*(?::[^=\n]{1,80})?=\s*${REQ_WHOLE}`, 'gm'))) holders.add(m[1]);
  // destructured from a holder: const params = await req.json(); const { amount } = params
  for (const m of text.matchAll(/(?:const|let|var)\s*\{([^}]{1,400})\}\s*(?::[^=]{1,80})?=\s*([A-Za-z_$][\w$]*)\s*[;\n]/g)) {
    if (!holders.has(m[2]) || m[2] === 'body' && !/\bbody\s*=/.test(text)) continue;
    for (const part of m[1].split(',')) { const n = /(?:^|:)\s*([A-Za-z_$][\w$]*)\s*(?:=.*)?$/.exec(part.trim()); if (n) names.add(n[1]); }
  }
  const build = () => {
    const parts = [REQ_SOURCE, String.raw`(?<![\w$.])(?:${[...holders].map((n) => n.replace(/\$/g, '\\$')).join('|')})(?:\.\w|\[|\.get\()`];
    if (names.size) parts.push(String.raw`(?<![\w$.'"])(?:${[...names].map((n) => n.replace(/\$/g, '\\$')).join('|')})\b(?!\s*:)`);
    return new RegExp(parts.join('|'));
  };
  // one or two steps on: const cents = Math.round(amount * 100)
  for (let pass = 0; pass < 2; pass++) {
    const re = build();
    for (const m of text.matchAll(/(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*(?::[^=\n]{1,60})?=\s*([^;\n]{1,200})/g)) {
      let rhs = m[2];
      if (chosenFromServer) {
        if (LOOKUP.test(rhs) && !re.test(rhs.replace(/\(.*$|\[.*$/s, ''))) continue;
        const pick = /^([^?]+?)\?(?![.?])([^:]+):(.+)$/.exec(rhs); // flag ? a : b: only the two values matter
        if (pick) rhs = pick[2] + ' ' + pick[3];
      }
      if (re.test(rhs)) names.add(m[1]);
    }
  }
  return { re: build(), names };
}
