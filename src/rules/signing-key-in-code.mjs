// tellsweep-ok-file signing-key-in-code: the rule names the settings it looks for
// The key a web framework signs sessions and cookies with, written into the code: Django's SECRET_KEY, Flask's
// secret_key or SECRET_KEY, Rails' secret_key_base. Anyone who reads the repository can then sign a session cookie
// for any user, and where sessions are pickled (Django's PickleSerializer, Rails' :marshal cookies) run code on the
// server. `django-admin startproject` writes one in, marked django-insecure-, and AI-built apps ship it. A key read
// from the environment passes, as do settings named for development, local or test runs and Rails' development and
// test keys. Source: the framework defaults list of cloudflare/security-audit-skill (MIT, commit 0af7d42).
import { NOT_APP, codeOf, djangoBaseSettings } from '../security.mjs';

const DEV_SETTINGS = /(?:^|\/)settings[/_.-]?(?:dev|development|local|test|testing|ci)[\w]*\.py$|(?:^|\/)(?:dev|local|test)_?settings\.py$/i;
const DJANGO = /\bINSTALLED_APPS\b|\bALLOWED_HOSTS\b|\bMIDDLEWARE\b|DJANGO_SETTINGS/;
const LIT = String.raw`(?:r|b)?(['"])((?:(?!\1)[^\\\n]|\\.){8,})\1`; // a string of 8 or more characters

// the setting and the key's first 6 characters, from the groups LIT captured: re-matching the quotes would miss a
// key that holds the other kind of quote, and print it whole
const snip = (m) => { const q = m[1], v = m[2], i = m[0].length - v.length - 1; return (m[0].slice(0, i) + v.slice(0, 6) + '...' + q).slice(0, 80); };

export default {
  id: 'signing-key-in-code',
  severity: 'P2',
  category: 'security',
  since: '0.17.0',
  what: 'A framework\'s session signing key written into the code (Django SECRET_KEY, Flask secret_key, Rails secret_key_base in production), so anyone with the repository can forge a signed-in session.',
  fix: 'Read it from the environment (SECRET_KEY = os.environ["DJANGO_SECRET_KEY"], app.secret_key = os.environ["FLASK_SECRET_KEY"], secret_key_base from Rails credentials or ENV), make a new one (python -c "import secrets; print(secrets.token_urlsafe(50))"), and treat the old one as leaked.',
  files: /\.py$|(?:^|\/)config\/(?:secrets\.yml|environments\/production\.rb|initializers\/[\w-]+\.rb)$/i,
  check(file, ctx) {
    if (NOT_APP.test(file.path) || djangoBaseSettings(file.path, ctx)) return [];
    const out = [];
    if (/\.py$/i.test(file.path)) {
      if (DEV_SETTINGS.test(file.path)) return [];
      // docstrings blanked too: library docs show a SECRET_KEY = '...' line as an example
      const text = codeOf(file.path, file.text).replace(/("""|''')[\s\S]*?\1/g, (d) => d.replace(/[^\n]/g, ' '));
      // Django: a settings module
      if (DJANGO.test(text) && /(?:^|\/)settings(?:\/[\w]+)?\.py$/i.test(file.path)) {
        for (const m of text.matchAll(new RegExp(String.raw`^SECRET_KEY\s*=\s*${LIT}`, 'gm'))) out.push({ at: m.index, snippet: snip(m) });
      }
      // the key startproject writes, also as the fallback of an environment lookup
      if (!out.length) for (const m of text.matchAll(/['"]django-insecure-[^'"\n]{8,}['"]/g)) out.push({ at: m.index, snippet: m[0].slice(0, 24) + '..."' });
      // Flask
      if (/\bflask\b|\bFlask\b/.test(text)) {
        for (const head of [String.raw`\b\w+\.secret_key\s*=\s*`, String.raw`\b\w+\.config\[\s*['"]SECRET_KEY['"]\s*\]\s*=\s*`, String.raw`^[ \t]*SECRET_KEY\s*=\s*`]) {
          for (const m of text.matchAll(new RegExp(head + LIT, 'gm'))) if (!out.some((o) => Math.abs(o.at - m.index) < 4)) out.push({ at: m.index, snippet: snip(m) });
        }
      }
      return out;
    }
    const text = file.text;
    if (/secrets\.yml$/i.test(file.path)) {
      // only the production block: Rails writes development and test keys in on purpose
      const block = /^production:[ \t]*\n((?:[ \t]+.*\n?|[ \t]*\n)*)/m.exec(text);
      if (block) {
        const m = /^[ \t]+secret_key_base:[ \t]*['"]?([0-9a-f]{30,}|[A-Za-z0-9+/_-]{30,})['"]?[ \t]*$/m.exec(block[1]);
        if (m) out.push({ at: block.index + 'production:'.length + 1 + m.index, snippet: `secret_key_base: ${m[1].slice(0, 6)}...` });
      }
      return out;
    }
    for (const m of text.matchAll(/^\s*config\.secret_key_base\s*=\s*(['"])([^'"\n]{16,})['"]/gm)) out.push({ at: m.index, snippet: `config.secret_key_base = ${m[1]}${m[2].slice(0, 6)}...${m[1]}` });
    return out;
  },
};
