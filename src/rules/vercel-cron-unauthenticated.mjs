// A job listed under "crons" in vercel.json whose route never checks who is calling. Vercel runs a cron job with a
// plain GET to a public URL, so anyone who finds /api/cron/send-emails can run it as often as they like. Vercel sends
// CRON_SECRET as a bearer token when it is set, and the handler has to compare it. The route is looked up from the path
// in vercel.json: Next.js app/ and pages/, Vercel's own api/ folder and SvelteKit. A middleware counts only when it
// checks a secret: one that checks a visitor's session can't be what lets the cron job in. A handler that is re-exported
// or wrapped by an imported function is not followed, and a health check or keep-alive ping is open to everyone by
// nature, so it passes.
import { NOT_APP, codeOf, CHECK, OUTBOUND } from '../security.mjs';

const CONFIG = /^(.*\/)?vercel\.json$/;
const MIDDLEWARE = /(?:^|\/)(?:middleware|proxy)\.[cm]?[jt]s$/i;
const SECRET = /(?:cron|internal|shared|api)_?secret/i;
// a helper named for the job: verifyCron(req), isCronRequest(req), the x-vercel-cron headers
const CRON_CHECK = /\b(?:is|check|verify|validate|assert|require|ensure|with|allow)\w*cron|x-vercel-cron(?!-schedule)|vercel-cron\//i;
const HANDLER = /export\s+(?:async\s+)?function\s+GET\b|export\s+const\s+GET\b[^=\n]*=\s*(?:async\b|\(|function\b|\w+\s*=>)|export\s+default\s+(?:async\s+)?(?:function\b|\()|module\.exports\s*=\s*(?:async\s+)?(?:function\b|\()|^class\s+handler\b|^app\s*=/m;

/* the URL a file answers, for a file under root (the folder vercel.json is in); null when it is not a route */
function routeOf(path, root) {
  const p = path.slice(root.length).replace(/^src\//, '');
  const url = (m) => '/' + m.split('/').filter((s) => s && !/^\(.*\)$/.test(s)).join('/');
  let m = /^app\/(?:(.*)\/)?route\.[cm]?[jt]s$/.exec(p) || /^routes\/(?:(.*)\/)?\+server\.[jt]s$/.exec(p);
  if (m) return url(m[1] || '');
  m = /^(?:pages\/)?(api\/.+?)(?:\/index)?\.(?:[cm]?[jt]s|py)$/.exec(p);
  return m ? url(m[1]) : null;
}
const sameRoute = (route, path) => {
  const a = route.split('/'), b = path.split('/');
  return a.length === b.length && a.every((s, i) => s === b[i] || /^\[\w+\]$/.test(s));
};

const HARMLESS = /health|keep[-_]?alive|heartbeat|warm[-_]?up|(?:^|[/_-])ping(?:$|[/_-])/i;

const cache = new WeakMap();
/* the cron paths of each vercel.json in the project: [{ root, paths }] */
function cronsOf(ctx) {
  if (cache.has(ctx)) return cache.get(ctx);
  const out = [];
  for (const f of ctx.files || []) {
    const m = CONFIG.exec(f.path);
    if (!m || NOT_APP.test(f.path)) continue;
    let crons = null;
    try { crons = JSON.parse(f.text)?.crons; } catch { continue; } // not valid JSON: Vercel refuses it too
    if (!Array.isArray(crons)) continue;
    const root = m[1] || '';
    const guarded = ctx.files.some((x) => x.path.startsWith(root) && MIDDLEWARE.test(x.path) && SECRET.test(codeOf(x.path, x.text)));
    const paths = crons.map((c) => c?.path).filter((p) => typeof p === 'string').map((p) => p.replace(/[?#].*$/, '').replace(/(.)\/+$/, '$1'));
    if (paths.length && !guarded) out.push({ root, paths });
  }
  cache.set(ctx, out);
  return out;
}

export default {
  id: 'vercel-cron-unauthenticated',
  severity: 'P1',
  category: 'security',
  since: '0.45.0',
  what: 'A route that vercel.json runs as a cron job, in a file that never checks CRON_SECRET or anything else about the caller, so anyone who requests the URL runs the job.',
  fix: 'Set CRON_SECRET in the project\'s environment variables (Vercel then sends it with each run), and at the top of the handler return 401 unless CRON_SECRET is set and the Authorization header is `Bearer ${process.env.CRON_SECRET}`. Then request the URL yourself with no header and make sure it refuses.',
  files: /\.(?:[cm]?[jt]s|py)$|(?:^|\/)vercel\.json$/i,
  check(file, ctx = { files: [file] }) {
    if (/\.json$/i.test(file.path) || NOT_APP.test(file.path)) return [];
    for (const { root, paths } of cronsOf(ctx)) {
      const route = file.path.startsWith(root) ? routeOf(file.path, root) : null;
      const path = route && paths.find((p) => sameRoute(route, p));
      if (!path || HARMLESS.test(path)) continue;
      const text = codeOf(file.path, file.text), handler = HANDLER.exec(text);
      if (!handler || CRON_CHECK.test(text) || CHECK.test(text.replace(OUTBOUND, ' '))) continue;
      return [{ at: handler.index, snippet: `cron job ${path} runs for anyone who requests it` }];
    }
    return [];
  },
};
