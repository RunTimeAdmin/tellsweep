// tellsweep-ok-file cors-wildcard: the rule names the settings it looks for
// CORS opened to every site: the cors() middleware with no options (it answers Access-Control-Allow-Origin: *),
// origin: '*', an Access-Control-Allow-Origin: * header, allow_origins=["*"], Flask-CORS with no origins, Django's
// CORS_ALLOW_ALL_ORIGINS. A public, read-only API can want that; an app with logins and user data should list its
// own domains. The worst case, reflecting any origin with credentials on, is called out on its own.
import { NOT_APP, codeOf, calls } from '../security.mjs';

const FILES = /\.(?:[cm]?[jt]sx?|py|go|rb|php)$|(?:^|\/)(?:vercel\.json|netlify\.toml|_headers|serverless\.ya?ml|firebase\.json)$/i;

export default {
  id: 'cors-wildcard',
  severity: 'P2',
  category: 'security',
  since: '0.16.0',
  what: 'CORS open to every website: cors() with no options, origin "*", an Access-Control-Allow-Origin: * header, allow_origins=["*"], or any origin reflected with credentials on.',
  fix: 'List the domains that may call the API: cors({ origin: ["https://yourapp.com"] }), allow_origins=["https://yourapp.com"]. Never pair a reflected or "*" origin with credentials.',
  files: FILES,
  check(file) {
    // a page or component setting Access-Control-Allow-Origin on its own fetch is a mix-up, not an open server
    if (NOT_APP.test(file.path) || /\.[jt]sx$/i.test(file.path)) return [];
    const text = /\.(?:json|toml|ya?ml)$|_headers$/i.test(file.path) ? file.text : codeOf(file.path, file.text), out = [];
    const add = (at, snippet) => out.push({ at, snippet: snippet.replace(/\s+/g, ' ').slice(0, 80) });
    if (/\.[cm]?[jt]sx?$/i.test(file.path)) {
      const usesCors = /(?:require\(\s*|from\s+)['"](?:cors|@fastify\/cors|@koa\/cors|hono\/cors)['"]/.test(text);
      if (usesCors) for (const c of calls(text, 'cors')) if (/^\(\s*\)$/.test(c.args)) add(c.at, c.head + c.args);
      for (const m of text.matchAll(/\borigin\s*:\s*(['"`])\*\1/g)) add(m.index, m[0]);
      for (const m of text.matchAll(/\borigin\s*:\s*true\b/g)) {
        const obj = text.slice(Math.max(0, m.index - 200), m.index + 200);
        if (/credentials\s*:\s*true/.test(obj)) add(m.index, 'origin: true with credentials: true');
      }
    }
    for (const m of text.matchAll(/(['"])Access-Control-Allow-Origin\1\s*[,:=]\s*(['"])\*\2/gi)) add(m.index, m[0]);
    for (const m of text.matchAll(/["']?key["']?\s*[:=]\s*["']Access-Control-Allow-Origin["'][\s\S]{0,40}?["']?value["']?\s*[:=]\s*["']\*["']/gi)) add(m.index, 'Access-Control-Allow-Origin: *');
    if (/_headers$/i.test(file.path)) for (const m of text.matchAll(/^\s*Access-Control-Allow-Origin\s*:\s*\*\s*$/gim)) add(m.index, m[0]);
    if (/\.py$/i.test(file.path)) {
      for (const m of text.matchAll(/\ballow_origins\s*=\s*\[\s*(['"])\*\1\s*\]/g)) add(m.index, m[0]);
      for (const m of text.matchAll(/^\s*CORS_(?:ALLOW_ALL_ORIGINS|ORIGIN_ALLOW_ALL)\s*=\s*True\b/gm)) add(m.index, m[0]);
      if (/\bflask_cors\b/.test(text)) for (const c of calls(text, 'CORS')) if (/^\(\s*\w+\s*\)$/.test(c.args) || /origins\s*=\s*(['"])\*\1/.test(c.args)) add(c.at, c.head + c.args);
    }
    if (/\.go$/i.test(file.path)) {
      for (const m of text.matchAll(/\bAllowAllOrigins\s*:\s*true|\bAllowedOrigins\s*:\s*\[\]string\{\s*"\*"\s*\}|\bAllowOrigins\s*:\s*\[\]string\{\s*"\*"\s*\}/g)) add(m.index, m[0]);
    }
    return out.slice(0, 1); // once a file: a shared headers object is often repeated in every response
  },
};
