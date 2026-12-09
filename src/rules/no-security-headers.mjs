// A web server or host config that never sets a security header. Content-Security-Policy (with frame-ancestors),
// Strict-Transport-Security and X-Content-Type-Options: nosniff are a few lines in helmet, next.config's headers(),
// vercel.json, netlify.toml or a _headers file. tellsweep looks for any of them anywhere in the project, or a library
// that sets them (helmet, @fastify/helmet, koa-helmet, Hono's secureHeaders, Flask-Talisman, django's
// SecurityMiddleware), and reports once, on the server file or config, when there are none. A static site with no
// server and no host config has nowhere to set them, and is left alone.
import { NOT_APP } from '../security.mjs';

const SERVER = /(?:require\(\s*|from\s+)['"](?:express|fastify|koa|hono|@hapi\/hapi)['"]/;
const CONFIG = /(?:^|\/)(?:next\.config\.[cm]?[jt]s|vercel\.json|netlify\.toml|_headers)$/i;
const SET = /helmet|secureHeaders|secure-headers|Content-Security-Policy|contentSecurityPolicy|frame-ancestors|X-Frame-Options|frameguard|Strict-Transport-Security|X-Content-Type-Options|nosniff|talisman|SecurityMiddleware|SECURE_HSTS_SECONDS|next-safe|@nosecone/;

const cache = new WeakMap();
function survey(ctx) {
  if (cache.has(ctx)) return cache.get(ctx);
  let setsAny = false, first = null;
  for (const f of ctx.files) {
    if (/(?:^|\/)node_modules\//.test(f.path)) continue;
    if (SET.test(f.text)) setsAny = true;
    if (!first && !NOT_APP.test(f.path) && (CONFIG.test(f.path) || (/\.[cm]?[jt]s$/i.test(f.path) && SERVER.test(f.text) && /\.listen\(|export\s+default\s+app|serve\(/.test(f.text)))) first = f.path;
  }
  const r = { setsAny, first };
  cache.set(ctx, r);
  return r;
}

export default {
  id: 'no-security-headers',
  severity: 'P2',
  category: 'security',
  since: '0.16.0',
  what: 'A server or host config (Express, Fastify, Koa, Hono, next.config, vercel.json, netlify.toml) and no security header anywhere in the project: no Content-Security-Policy, frame-ancestors, HSTS or nosniff (reported once).',
  fix: 'Add helmet (app.use(helmet())) or a headers() block in next.config / vercel.json with Content-Security-Policy (including frame-ancestors \'self\'), Strict-Transport-Security and X-Content-Type-Options: nosniff. Check the live site at securityheaders.com.',
  files: /\.[cm]?[jt]s$|(?:^|\/)(?:vercel\.json|netlify\.toml|_headers|settings\.py|requirements[\w.-]*\.txt|pyproject\.toml)$/i,
  check(file, ctx = { files: [file] }) {
    const { setsAny, first } = survey(ctx);
    return !setsAny && file.path === first ? [{ at: null, snippet: `${file.path}: no security headers set anywhere in the project` }] : [];
  },
};
