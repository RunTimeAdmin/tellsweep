// A password hashed with a fast hash (MD5, SHA-1, SHA-256, SHA-512) or stored with base64. A GPU tries billions of
// those a second, so a leaked table gives up most passwords in a day. Password storage wants a slow hash made for
// it: argon2, bcrypt, scrypt or PBKDF2.
import { NOT_APP, codeOf } from '../security.mjs';

const PW = String.raw`[\w.$\[\]'"]*?\b(?:password|passwd|pwd|pass|plain_?password|plainPassword|newPassword|new_password|userPassword|user_password)\b`;
const PATTERNS = [
  new RegExp(String.raw`createHash\(\s*['"](?:md5|sha1|sha-1|sha256|sha-256|sha512|sha-512)['"]\s*\)\s*\.update\(\s*${PW}`, 'gi'),
  new RegExp(String.raw`(?:\bCryptoJS\.|(?<![\w.$]))(?:MD5|SHA1|SHA256|SHA512|md5|sha1|sha256|sha512)\(\s*${PW}`, 'g'),
  new RegExp(String.raw`\bhashlib\.(?:md5|sha1|sha224|sha256|sha384|sha512)\(\s*${PW}`, 'gi'),
  new RegExp(String.raw`\bhashlib\.new\(\s*['"](?:md5|sha1|sha256|sha512)['"]\s*,\s*${PW}`, 'gi'),
  new RegExp(String.raw`\b(?:md5|sha1)\(\s*\$\w*pass\w*`, 'gi'), // PHP
  new RegExp(String.raw`\bbtoa\(\s*${PW}`, 'g'),
];

export default {
  id: 'weak-password-hash',
  severity: 'P1',
  category: 'security',
  since: '0.16.0',
  what: 'A password hashed with MD5, SHA-1 or SHA-256/512 (or base64-encoded), which a leaked database gives up quickly. Passwords need a slow hash made for them.',
  fix: 'Use argon2 (argon2id) or bcrypt from a maintained library, or better, a sign-in provider or passkeys. Rehash old hashes at the next login.',
  files: /\.(?:[cm]?[jt]sx?|py|php)$/i,
  check(file) {
    if (NOT_APP.test(file.path)) return [];
    const text = codeOf(file.path, file.text), out = [];
    // SHA-1 of a password is what the Have I Been Pwned range API takes (the first five hex characters are sent)
    if (/pwnedpasswords\.com|haveibeenpwned/i.test(file.text)) return [];
    // a file that loads a slow-hash library and replaces the password with its fast hash (password = sha512(password))
    // is pre-hashing before handing it on: NodeBB sends that to bcrypt in a worker process
    const slowLib = /(?:require\(\s*|from\s+|import\s+)['"]?(?:bcrypt|bcryptjs|argon2|@node-rs\/(?:bcrypt|argon2)|scrypt-js|passlib)\b/.test(text);
    for (const re of PATTERNS) for (const m of text.matchAll(re)) {
      // a fast hash as a pre-hash into a slow one (SHA-256 first, so bcrypt's 72-byte cut does not drop entropy) is fine:
      // the function is named for the slow hash (_prepare_password_for_bcrypt) or calls it right there
      const fn = /(?:\bdef|\bfunction|\bconst|\blet)\s+([\w$]+)[^\n]*\n(?:(?!\n\S)[\s\S])*$/.exec(text.slice(Math.max(0, m.index - 600), m.index))?.[1] ?? '';
      const replaced = /\b(\w+)\s*=\s*(?:await\s+)?[\w.]*$/.exec(text.slice(Math.max(0, m.index - 80), m.index));
      if (slowLib && replaced && /[\w$]+$/.exec(m[0])?.[0] === replaced[1]) continue;
      if (/bcrypt|argon|scrypt|pre_?hash/i.test(fn) || /\b(?:bcrypt|argon2|scrypt|pbkdf2)[\w.]*\s*\(/i.test(text.slice(Math.max(0, m.index - 300), m.index + 300))) continue;
      out.push({ at: m.index, snippet: m[0].slice(0, 80) });
    }
    return out.filter((h, i) => out.findIndex((o) => Math.abs(o.at - h.at) < 12) === i);
  },
};
