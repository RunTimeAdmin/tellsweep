// An admin route with no sign-in check anywhere near it: app.get('/admin/users', (req, res) => ...) with the handler
// straight after the path, a Next.js app/api/admin/.../route.ts or pages/api/admin/ file, a FastAPI or Flask
// /admin route, in a file that never mentions auth, a session, a token, a role or a guard, with no middleware file
// in the project that covers /admin. Hiding the admin link in the UI does not stop anyone typing the URL. Whether a
// check further up (a router mounted behind auth in another file) protects it can't be seen from one file, so the
// rule only reports when nothing in the file hints at a check, and stays P2. A handler that changes data (POST, PUT,
// PATCH, DELETE) is P1, unless some file in the project mounts a guard (app.use(requireAuth)) that may cover it.
import { NOT_APP, codeOf } from '../security.mjs';

const JS_ROUTE = /\b(?:app|router|server|api|admin\w*|\w+Router)\.(get|post|put|patch|delete|all)\(\s*['"`]((?:\/api)?(?:\/v\d+)?\/admin\b[^'"`]*)['"`]\s*,\s*(?:async\s+)?(?:\(\s*\{?\s*req|\(\s*request|function\s*\(|req\s*=>|\(\s*c\s*\)|c\s*=>|ctx\s*=>|\(\s*ctx)/g;
const PY_ROUTE = /@\w+\.(get|post|put|patch|delete|route|api_route)\(\s*['"]((?:\/api)?(?:\/v\d+)?\/admin\b[^'"]*)['"]/g;
const FILE_ROUTE = /(?:^|\/)(?:app\/(?:.*\/)?api|pages\/api)\/(?:.*\/)?admin(?:\/|\.[cm]?[jt]sx?$)/i;
// anything that looks like a check: a guard, a session, a token, a role, a provider's helper
const CHECK = /auth|session|jwt|token|verify|protect|guard|require|is_?admin|admins?_?only|staff_member_required|superuser|role|current_?user|req\.user|request\.user|getUser|clerk|passport|permission|Depends\(|dependencies\s*=|login_required|_required\b|middleware|cookies\(\)|headers\(\)|api_?key|secret|password|signature|unauthori[sz]ed|forbidden|40[13]/i;

const cache = new WeakMap();
/* a Next.js middleware file (or proxy.ts) that names /admin or matches every path */
function middlewareCovers(ctx) {
  if (!cache.has(ctx)) cache.set(ctx, (ctx.files || []).some((f) => /(?:^|\/)(?:src\/)?(?:middleware|proxy)\.[cm]?[jt]s$/i.test(f.path) && /admin|matcher\s*:\s*\[?\s*['"]\/(?:\(\.\*\)|:path\*)|auth/i.test(f.text)));
  return cache.get(ctx);
}

const MUTATES = /^(?:post|put|patch|delete)$/;
// a file route that changes data: an exported POST, PUT, PATCH or DELETE, or a pages/api handler that looks for one
const FILE_MUTATES = /export\s+(?:async\s+)?(?:function|const)\s+(?:POST|PUT|PATCH|DELETE)\b|\.method\s*={2,3}\s*['"](?:POST|PUT|PATCH|DELETE)['"]|case\s+['"](?:POST|PUT|PATCH|DELETE)['"]/;
const GUARD = /(?:\.use\(|include_router\(|before_request|add_middleware\(|register\()[^;\n]{0,200}(?:auth(?!or)|session|jwt|passport|clerk|guard|protect|require[A-Z_]|login|admin_?only|is_?admin)/i;
// a route that hands the request to another route's handler, which may do the check
const DELEGATES = /(?:from\s*|import\(\s*|require\(\s*)['"][^'"]*\/route(?:\.[cm]?[jt]s)?['"]/;
const guards = new WeakMap();
/* does any file mount a guard over other routes? */
function guarded(ctx) {
  if (!guards.has(ctx)) guards.set(ctx, (ctx.files || []).some((f) => /\.(?:[cm]?[jt]s|py)$/i.test(f.path) && !NOT_APP.test(f.path) && GUARD.test(f.text)));
  return guards.get(ctx);
}

export default {
  id: 'admin-route-no-auth',
  severity: 'P2', // P1 for a handler that changes data
  category: 'security',
  since: '0.18.0',
  what: 'An /admin route or API handler in a file with no sign-in, session, token or role check anywhere, and no middleware covering /admin, so anyone who guesses the URL can use it.',
  fix: 'Check the session and the admin role on the server in every admin handler (or in middleware that covers /admin and /api/admin), and return 401 or 403 before doing anything. Then request the route signed out, and signed in as a normal user, and make sure both are refused.',
  files: /\.(?:[cm]?[jt]sx?|py)$/i,
  check(file, ctx = { files: [file] }) {
    if (NOT_APP.test(file.path)) return [];
    const text = codeOf(file.path, file.text);
    if (CHECK.test(text)) return [];
    const out = [], rated = (changes) => (changes && !DELEGATES.test(text) && !guarded(ctx) ? { severity: 'P1' } : {});
    if (FILE_ROUTE.test(file.path) && /export\s+(?:async\s+)?(?:function\s+(?:GET|POST|PUT|PATCH|DELETE)|const\s+(?:GET|POST|PUT|PATCH|DELETE))|export\s+default\s+(?:async\s+)?function/.test(text) && !middlewareCovers(ctx)) {
      out.push({ at: 0, snippet: `${file.path.replace(/^.*?\b(?:app|pages)\//, '/').replace(/\/route\.[cm]?[jt]sx?$|\.[cm]?[jt]sx?$/, '')} with no auth check`, ...rated(FILE_MUTATES.test(text)) });
    }
    for (const m of text.matchAll(/\.py$/i.test(file.path) ? PY_ROUTE : JS_ROUTE)) out.push({ at: m.index, snippet: `${m[2]} with no auth check`, ...rated(MUTATES.test(m[1])) });
    return out;
  },
};
