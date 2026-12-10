// An error's stack trace sent back to the browser: err.stack in res.json/res.send or a Response, or Python's
// traceback.format_exc() returned from a view. A stack trace shows file paths, library versions and sometimes
// queries, which helps an attacker map the app. One shown only in development (NODE_ENV checks) passes.
import { NOT_APP, codeOf, calls } from '../security.mjs';

const DEV_ONLY = /NODE_ENV|development|isDev|IS_DEV|DEBUG|__DEV__|dev\b|import\.meta\.env\.DEV|settings\.DEBUG|app\.debug/;

export default {
  id: 'stack-trace-response',
  severity: 'P2',
  category: 'security',
  since: '0.16.0',
  what: 'An error\'s stack trace sent to the user in a response (err.stack in res.json, traceback.format_exc() returned from a view, Spring Boot\'s include-stacktrace=always), which hands file paths and library versions to anyone who triggers an error.',
  fix: 'Log the full error on the server and send the user a short message and an id they can quote: res.status(500).json({ error: "Something failed", id }).',
  files: /\.(?:[cm]?[jt]sx?|py)$|(?:^|\/)application(?:-[\w-]+)?\.(?:properties|ya?ml)$/i,
  check(file) {
    if (NOT_APP.test(file.path)) return [];
    // Spring Boot's error page told to include the trace (cloudflare/security-audit-skill, MIT, 0af7d42)
    if (!/\.(?:[cm]?[jt]sx?|py)$/i.test(file.path)) {
      if (/(?:^|\/)application-(?:dev|development|local|test|testing|ci)[\w-]*\.\w+$/i.test(file.path)) return [];
      return [...file.text.matchAll(/^[ \t]*(?:server\.error\.)?include-stacktrace\s*[=:]\s*['"]?always\b/gm)].map((m) => ({ at: m.index + m[0].length - m[0].trimStart().length, snippet: m[0].trim() }));
    }
    const text = codeOf(file.path, file.text), out = [];
    const RESP = /\.py$/i.test(file.path)
      ? '(?:jsonify|JSONResponse|HttpResponse|JsonResponse|Response|make_response|HTTPException|PlainTextResponse|abort)'
      : '(?:[\\w$.]*(?:res|response|reply|ctx|c)\\.(?:status\\(\\s*\\d+\\s*\\)\\.)?(?:json|send|end|write)|(?:NextResponse|Response)\\.json|new\\s+Response)';
    for (const c of calls(text, RESP)) {
      const leak = /\.py$/i.test(file.path) ? /traceback\.format_exc\(\)|traceback\.format_exception\(/.test(c.args) : /\b\w+\.stack\b/.test(c.args);
      if (leak && !DEV_ONLY.test(c.args)) out.push({ at: c.at, snippet: (c.head + c.args).replace(/\s+/g, ' ').slice(0, 80) });
    }
    if (/\.py$/i.test(file.path)) for (const m of text.matchAll(/^\s*return\s+[^\n]*traceback\.format_exc\(\)/gm)) out.push({ at: m.index, snippet: m[0].trim().slice(0, 80) });
    return out;
  },
};
