// A login, OTP or password reset route the app handles itself, in a project with no rate limiter anywhere: no
// express-rate-limit, @upstash/ratelimit, rate-limiter-flexible, slowapi, Flask-Limiter, django-axes, Nest's
// throttler, Go's x/time/rate, tollbooth or httprate, nginx limit_req, no counter of failed attempts. Then a script can try passwords, or every 6-digit code,
// as fast as the server answers. A route that hands the work to an auth provider (Supabase, Firebase, Clerk, Auth0,
// Cognito) is left alone: the provider limits those. A limit set only at the host or a WAF is invisible here: when
// that is where it lives, waive the finding with a reason (tellsweep-ok login-no-rate-limit: limited at Cloudflare).
import { NOT_APP, codeOf } from '../security.mjs';

const AUTH = String.raw`log-?in|sign-?in|otp|send-?otp|verify-?otp|verify-?code|resend-?code|2fa|mfa|magic-?link|forgot-?password|reset-?password|password[-/]reset|password[-/]forgot|request-?reset`;
const JS_ROUTE = new RegExp(String.raw`\.(?:post|all|put)\(\s*['"\`]([^'"\`]*\/(?:${AUTH}))\/?['"\`]`, 'gi');
const PY_ROUTE = new RegExp(String.raw`@\w+\.(?:post|route|api_route)\(\s*['"]([^'"]*\/(?:${AUTH.replace(/-\?/g, '[-_]?')}))\/?['"]`, 'gi');
// Go: gin, echo, fiber and chi share the .POST/.Post form above; net/http and gorilla register a path with HandleFunc
// ("POST /login" since Go 1.22)
const GO_ROUTE = new RegExp(String.raw`\.(?:HandleFunc|Handle)\(\s*["\`](?:POST\s+)?([^"\`\s]*\/(?:${AUTH}))\/?["\`]`, 'gi');
const FILE_ROUTE = new RegExp(String.raw`(?:^|\/)(?:app|pages)\/(?:.*\/)?api\/(?:.*\/)?(?:${AUTH})(?:\/route|\/index)?\.[cm]?[jt]s$`, 'i');
const LIMITER = /rate[-_ ]?limit|ratelimit|rate_?limiter|express-brute|slow-?down|throttl|slowapi|flask[-_]limiter|\bLimiter\b|django-axes|\baxes\b|limit_req|golang\.org\/x\/time\/rate|NewLimiter|tollbooth|httprate|ulule\/limiter|bottleneck|arcjet|lockout|locked_?until|failed_?(?:login_?)?attempts|login_?attempts|max_?attempts|attempt_?count|brute/i;
// the route calls an auth provider that limits sign-in and OTP attempts on its side
const PROVIDER = /auth\.signIn|signInWith|auth\.verifyOtp|auth\.resetPasswordForEmail|\bclerk|auth0|firebase|cognito|InitiateAuth|stytch|workos|kinde|descope|supertokens|lucia|better-auth|next-auth|NextAuth|passport\.authenticate|getAuth\(/i;

const cache = new WeakMap();
function limited(ctx) {
  if (!cache.has(ctx)) cache.set(ctx, (ctx.files || []).some((f) => LIMITER.test(f.text)));
  return cache.get(ctx);
}

export default {
  id: 'login-no-rate-limit',
  severity: 'P2',
  category: 'security',
  since: '0.18.0',
  what: 'A login, OTP or password reset route in a project with no rate limiter or failed-attempt counter anywhere, so a script can guess passwords or every 6-digit code.',
  fix: 'Limit attempts per IP and per account on these routes (express-rate-limit, @upstash/ratelimit, rate-limiter-flexible, slowapi, Flask-Limiter, django-axes, in Go golang.org/x/time/rate, tollbooth or httprate), lock or slow an account after repeated failures, and expire OTP codes after a few tries. If the host or a WAF already limits them, waive this with that reason.',
  files: /\.(?:[cm]?[jt]s|py|rb|php|go)$|(?:^|\/)(?:package\.json|go\.mod|requirements[^/]*\.txt|pyproject\.toml|Pipfile|Gemfile|composer\.json|[^/]*nginx[^/]*\.conf|nginx\/[^/]+|vercel\.json)$/i,
  check(file, ctx = { files: [file] }) {
    if (NOT_APP.test(file.path) || !/\.(?:[cm]?[jt]s|py|rb|php|go)$/i.test(file.path)) return [];
    const text = codeOf(file.path, file.text), out = [];
    const go = /\.go$/i.test(file.path);
    const routes = [...text.matchAll(/\.py$/i.test(file.path) ? PY_ROUTE : JS_ROUTE), ...(go ? text.matchAll(GO_ROUTE) : [])].map((m) => ({ at: m.index, snippet: `POST ${m[1]}` }));
    if (FILE_ROUTE.test(file.path) && /export\s+(?:async\s+)?(?:function\s+POST|const\s+POST)|export\s+default\s+(?:async\s+)?function/.test(text)) routes.push({ at: 0, snippet: file.path.replace(/^.*?\b(?:app|pages)\//, '/').replace(/\/(?:route|index)?\.[cm]?[jt]s$|\.[cm]?[jt]s$/, '') });
    if (!routes.length || PROVIDER.test(text) || limited(ctx)) return out;
    for (const r of routes) out.push({ at: r.at, snippet: `${r.snippet} with no rate limit in the project` });
    return out;
  },
};
