// An API route that calls a paid AI model with no sign-in check in the file and no rate limiter in the project, so
// anyone who finds /api/chat in the browser's network tab can call it from a script, on the owner's bill. Reads
// Next.js route files, Supabase Edge Functions, and Express, Hono, Fastify, Flask and FastAPI routes whose handler and
// model call share a file; a call made in a helper file is not followed. A route counts as covered when its file
// mentions a session, a token check, a captcha or a guard; when a middleware or an app.use() in the project does (not
// for Edge Functions, which run on their own); or when the project has a limiter, quota or credits anywhere. Supabase's
// verify_jwt does not count: the anon key every page ships is a valid JWT. A route that takes the visitor's own API
// key spends the visitor's money and passes.
import { NOT_APP, codeOf, stringsBlanked, requestInput } from '../security.mjs';

const AI_URL = /api\.(?:openai|anthropic|groq|mistral|deepseek|perplexity|together|x)\.(?:com|ai|xyz)\/|generativelanguage\.googleapis\.com\/|openrouter\.ai\/api|ai\.gateway\.lovable\.dev/;
const AI_CALL = /\.chat\.completions\.create\(|\.responses\.create\(|\b(?:anthropic|claude)\w*\.(?:beta\.)?messages\.(?:create|stream)\(|\b(?:streamText|generateText|generateObject|streamObject)\(|\.generateContent(?:Stream)?\(|\bgenerate_content\(|\.images\.generate\(|\breplicate\.run\(/;
const EDGE = /(?:^|\/)supabase\/functions\/([\w-]+)\/[\w-]+\.[jt]s$/;
const NEXT = /(?:^|\/)(?:app\/(?:.*\/)?route|pages\/api\/.+)\.[cm]?[jt]s$/;
const NEXT_HANDLER = /export\s+(?:async\s+)?function\s+(?:POST|GET|PUT)\b|export\s+const\s+(?:POST|GET|PUT)\s*=|export\s+default\s+(?:async\s+)?(?:function|\()/;
const JS_ROUTE = /\b(?:app|router|server|api|fastify|\w+(?:Router|Routes|App))\.(?:post|get|put|all)\(\s*['"`](\/[^'"`]*)['"`]/g;
const PY_ROUTE = /@\w+\.(?:post|get|put|route|api_route)\(\s*['"](\/[^'"]*)['"]/g;
// a sign of a sign-in check. "auth" but not author, authority or authentic; the name of a vendor's sign-in helper;
// a shared secret or signature (cron jobs, webhooks); a captcha
const CHECK = /auth(?!ority|orit|entic(?!at)|or(?!i[sz]))|session|jwt|getUser|getClaims|current_?user|req(?:uest)?\.user|clerk|cookies|login_required|Depends\(|passport|password|passcode|captcha|turnstile|arcjet|signature|svix|(?:cron|webhook|internal|shared|api)_?secret|x-api-key|guard|\b(?:require|ensure|assert|check|with|validate|verify)_?(?:user|login|admin|access|member|token|key|request)/i;
// the call out to the model names Authorization too, and so do CORS header lists: neither checks anyone
const OUTBOUND = /['"]?Authorization['"]?\s*:\s*(?:[`'"]\s*(?:Bearer|Key|Token)\b|f['"]Bearer)[^\n]*|['"`]Access-Control-Allow-Headers['"`][^\n]*(?:\n\s*['"`][^\n]*)?|\ballow(?:ed)?_?headers\b[^\n]*/gi;
// read with string contents blanked: "rate limit exceeded" in an error message is the provider's limit, not the app's
const LIMITER = /rate_?limit(?!_?(?:error|exceeded))|limiter|ThrottlerModule|@Throttle|slow_?down|quota(?!\W{0,3}(?:exceeded|error))|usage_?limit|daily_?limit|credits/i;
const LIMITER_PACKAGE = /['"](?:express-rate-limit|@upstash\/ratelimit|rate-limiter-flexible|express-slow-down|@fastify\/rate-limit|hono-rate-limiter|@nestjs\/throttler|@arcjet\/[\w-]+|bottleneck)['"]|\bslowapi\b|flask[-_]limiter/i;
const WRAPPED = /(?:\.use\(|include_router\(|before_request|add_middleware\(|register\()[^;\n]{0,200}(?:auth(?!or)|session|jwt|passport|clerk|guard|protect|require|login|captcha)/i;
const CODE = /\.(?:[cm]?[jt]s|py)$/i;
const MIDDLEWARE = /(?:^|\/)(?:middleware|proxy)\.[cm]?[jt]s$/i;

const cache = new WeakMap();
/* what the rest of the project says: { limited, wrapped } */
function project(ctx) {
  if (cache.has(ctx)) return cache.get(ctx);
  const out = { limited: false, wrapped: false };
  for (const f of ctx.files || []) {
    if (NOT_APP.test(f.path) || !(CODE.test(f.path) || /(?:^|\/)package\.json$/.test(f.path))) continue;
    if (!out.limited && LIMITER_PACKAGE.test(f.text)) out.limited = true;
    if (!CODE.test(f.path)) continue;
    // the cheap test on the raw text first, then the careful one
    if (!out.limited && LIMITER.test(f.text) && LIMITER.test(stringsBlanked(codeOf(f.path, f.text)))) out.limited = true;
    if (!out.wrapped && (MIDDLEWARE.test(f.path) ? CHECK.test(f.text) : WRAPPED.test(f.text))) out.wrapped = true;
    if (out.limited && out.wrapped) break;
  }
  cache.set(ctx, out);
  return out;
}

export default {
  id: 'ai-route-no-auth',
  severity: 'P2',
  category: 'security',
  since: '0.44.0',
  what: 'An API route that calls a paid AI model (OpenAI, Anthropic, Gemini, Groq, OpenRouter and the like) with no sign-in check in the file and no rate limit in the project, so a stranger with a script can run up the owner\'s bill.',
  fix: 'Check the session on the server before the model call, limit requests per user and per day, and set the input size and the output token cap in the server\'s code, not from the request. Set a spending limit with the provider too. If the route is open on purpose, or the host limits it, waive this with that reason.',
  files: /\.(?:[cm]?[jt]s|py)$|(?:^|\/)package\.json$/i,
  check(file, ctx = { files: [file] }) {
    if (!CODE.test(file.path) || NOT_APP.test(file.path)) return [];
    if (!AI_URL.test(file.text) && !AI_CALL.test(file.text)) return [];
    const text = codeOf(file.path, file.text), call = AI_CALL.exec(text) || AI_URL.exec(text);
    if (!call) return [];
    const edge = EDGE.exec(file.path);
    let route = null;
    if (edge) route = /\bserve\(/.test(text) ? `/functions/v1/${edge[1]}` : null;
    else if (NEXT.test(file.path)) route = NEXT_HANDLER.test(text) ? file.path.replace(/^.*?(?:^|\/)(?:app|pages)\//, '/').replace(/\/route\.[cm]?[jt]s$|\.[cm]?[jt]s$/, '') : null;
    else {
      // the route the call sits under: the last one declared before it, or the first in the file
      const all = [...text.matchAll(/\.py$/i.test(file.path) ? PY_ROUTE : JS_ROUTE)];
      route = (all.filter((m) => m.index < call.index).pop() || all[0])?.[1] ?? null;
    }
    if (!route || CHECK.test(text.replace(OUTBOUND, ' '))) return [];
    const around = project(ctx);
    if (around.limited || (around.wrapped && !edge)) return [];
    if ([...requestInput(text).names].some((n) => /api_?key/i.test(n))) return []; // the visitor's own key
    return [{ at: call.index, snippet: `${route === '/' ? file.path : route} calls a paid model with no sign-in check or rate limit` }];
  },
};
