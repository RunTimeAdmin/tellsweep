// A login cookie that script or plain HTTP can read: a session, token or auth cookie set without httpOnly, or any
// cookie set with secure: false or httpOnly: false written out, a session middleware whose cookie says secure:
// false, Django's SESSION_COOKIE_SECURE = False, or a token written to document.cookie. A secure flag that depends on
// the environment (secure: process.env.NODE_ENV === 'production') is fine and is left alone.
import { NOT_APP, codeOf, calls } from '../security.mjs';

const AUTHY = /(?:^|[-_.\s])(?:session|sess|sid|token|jwt|auth|access|refresh|id_token|remember|login|connect\.sid)|(?:token|session|auth|jwt)$/i;

export default {
  id: 'insecure-cookie',
  severity: 'P2',
  category: 'security',
  since: '0.16.0',
  what: 'A session or token cookie without httpOnly, a cookie with secure: false or httpOnly: false, or a token written to document.cookie, so script on the page or anyone on the network can read it.',
  fix: 'Set login cookies with httpOnly: true, secure: true and sameSite: "lax" (or "strict"), and set them from the server. In Django: SESSION_COOKIE_SECURE = True.',
  files: /\.(?:[cm]?[jt]sx?|py)$/i,
  check(file) {
    if (NOT_APP.test(file.path)) return [];
    const text = codeOf(file.path, file.text), out = [];
    const add = (at, snippet) => out.push({ at, snippet: snippet.replace(/\s+/g, ' ').slice(0, 80) });
    if (/\.py$/i.test(file.path)) {
      if (/(?:^|\/)settings(?:\/\w+)?\.py$/i.test(file.path)) for (const m of text.matchAll(/^\s*(?:SESSION_COOKIE_SECURE|SESSION_COOKIE_HTTPONLY|CSRF_COOKIE_SECURE)\s*=\s*False\b/gm)) add(m.index, m[0].trim());
      for (const c of calls(text, '[\\w.]*set_cookie')) {
        const name = /^\(\s*(?:key\s*=\s*)?(['"])([^'"]+)\1/.exec(c.args)?.[2] ?? '';
        if (/httponly\s*=\s*False|secure\s*=\s*False/.test(c.args)) add(c.at, c.head + c.args);
        else if (AUTHY.test(name) && !/csrf|xsrf/i.test(name) && !/httponly\s*=/.test(c.args)) add(c.at, `${c.head.trim()}'${name}' with no httponly`);
      }
      return out;
    }
    // res.cookie('token', t, {...}), cookies().set('session', ...), setCookie(c, 'auth', ...)
    for (const c of calls(text, '[\\w.$]*(?:\\.cookie|cookies\\(\\)\\.set|cookies\\.set|setCookie)')) {
      const name = /^\(\s*(?:\w+\s*,\s*)?(['"`])([^'"`]+)\1/.exec(c.args)?.[2] ?? /\bname\s*:\s*(['"`])([^'"`]+)\1/.exec(c.args)?.[2] ?? '';
      if (/\bhttpOnly\s*:\s*false\b|\bsecure\s*:\s*false\b/i.test(c.args)) add(c.at, c.head + c.args);
      // options from a helper (authCookieOptions()) are set elsewhere; only a missing or written-out object is read
      else if (name && AUTHY.test(name) && /^\(\s*(?:\w+\s*,\s*)?(['"`])[^'"`]+\1\s*,\s*[^,]+?(?:,\s*\{[\s\S]*\})?\s*\)$/.test(c.args) && !/csrf|xsrf/i.test(name) && !/\bhttpOnly\b/i.test(c.args) && !/clearCookie|\.delete/.test(c.head)) add(c.at, `${c.head.trim()}'${name}' with no httpOnly`);
    }
    // session({ cookie: { secure: false } })
    for (const c of calls(text, '(?:session|cookieSession|expressSession)')) {
      if (/cookie\s*:\s*\{[^}]*\bsecure\s*:\s*false\b/.test(c.args) || /\bhttpOnly\s*:\s*false\b/.test(c.args)) add(c.at, c.head + c.args);
    }
    for (const m of text.matchAll(/document\.cookie\s*=\s*(['"`])\s*(?:access_?token|refresh_?token|auth_?token|id_?token|token|jwt|session(?:_?id)?|sid|auth)\s*=/gi)) add(m.index, m[0]);
    return out;
  },
};
