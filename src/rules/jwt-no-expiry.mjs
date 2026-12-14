// A JSON Web Token signed with no expiry: jwt.sign(...) with no expiresIn, jwt.encode(...) in a file that never sets
// "exp", or jose's SignJWT with no setExpirationTime. A token like that works forever, so one that leaks (a log, a
// screenshot, a stolen laptop) is a permanent key to the account.
import { NOT_APP, codeOf, calls, literalsMasked } from '../security.mjs';

const EXPIRY = /expiresIn|expires_in|\bexp\b|maxAge|expiresAt|expiration|ttl/i;

export default {
  id: 'jwt-no-expiry',
  severity: 'P2',
  category: 'security',
  since: '0.16.0',
  what: 'A JWT signed with no expiry (no expiresIn, exp or setExpirationTime), so a leaked token never stops working.',
  fix: 'Give access tokens a short life (jwt.sign(payload, secret, { expiresIn: "15m" })) and use a refresh token, or let a sign-in provider handle sessions.',
  files: /\.(?:[cm]?[jt]sx?|py)$/i,
  check(file) {
    if (NOT_APP.test(file.path)) return [];
    const text = codeOf(file.path, file.text), out = [];
    // the payload may be built elsewhere in the file with its exp already in it
    if (/['"]exp['"]\s*:|\bexp\s*:|\bexp\s*=|setExpirationTime|expiresIn\s*[:=]|expires_delta|timedelta\(/.test(text)) return [];
    if (/\.py$/i.test(file.path)) {
      if (!/\bimport\s+jwt\b|from\s+jose\s+import\s+jwt|from\s+jwt\s+import/.test(text)) return [];
      for (const c of calls(text, 'jwt\\.encode')) if (!EXPIRY.test(c.args)) out.push({ at: c.at, snippet: literalsMasked(c.text).slice(0, 80) });
      return out;
    }
    for (const c of calls(text, '(?:jwt|jsonwebtoken|JWT)\\.sign')) if (!EXPIRY.test(c.args)) out.push({ at: c.at, snippet: literalsMasked(c.text).replace(/\s+/g, ' ').slice(0, 80) });
    for (const m of text.matchAll(/new\s+SignJWT\(/g)) out.push({ at: m.index, snippet: 'new SignJWT(...) with no setExpirationTime' });
    return out;
  },
};
