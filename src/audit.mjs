// tellsweep audit: the app security pass (--preset security) plus a 14-item checklist of what to audit in a web app
// before strangers find it: exposed admin routes, IDOR, API keys in frontend code, client-side price trust,
// negative quantities, unverified payment webhooks, coupon reuse, role escalation at signup, missing rate limits on
// login and OTP, prompt injection, XSS in user fields, unsafe file uploads, exposed .env or .git, and SQL injection.
//
// Half of that list is patterns a file shows, and rules check those. The other half is business logic (whose order
// is this? can a coupon be used twice? what happens with quantity -3?) that no regex can judge without drowning a
// real repo in false alarms. For those the sheet asks the question and lists the files where the answer lives, as
// leads for a person or a coding agent to read, never as findings. docs/audit.md has the list and an agent prompt.
import { NOT_APP } from './security.mjs';

const CODE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro|py|rb|php|go|java|kt|cs|sql)$/i;
const ROUTE = /\.(?:get|post|put|patch|delete|all)\(\s*['"`]\/|@\w+\.(?:get|post|put|patch|delete|route)\(|export\s+(?:async\s+)?function\s+(?:GET|POST|PUT|PATCH|DELETE)\b|urlpatterns|Route::|@(?:Get|Post|Put|Patch|Delete)Mapping|\bfunc\s+\w+\(\s*w\s+http\.ResponseWriter/;

export const CHECKLIST = [
  { n: 1, title: 'Exposed admin routes', rules: ['admin-route-no-auth', 'debug-endpoint-exposed'],
    ask: 'Does every admin page and admin API check the session and the admin role on the server? Request each one signed out and as a normal user.',
    lead: (f) => /(?:^|\/)admin\b|['"`]\/(?:api\/)?admin\b/i.test(f.path + (ROUTE.test(f.text) ? f.text : '')) },
  { n: 2, title: 'IDOR (one user reading or changing another\'s records)', rules: [],
    ask: 'Where a route takes a record id (/orders/:id, [id], {id}, ?id=), does the query also filter by the signed-in user or check ownership? Try it with two accounts.',
    lead: (f) => /:\w*id\b|\[\w*id\]|\{\w*id\}|<int:\w*id>|params\.\w*id|params\[['"]\w*id['"]\]|query\.\w*id\b|searchParams\.get\(\s*['"]\w*id['"]\)/i.test(f.text) && /findById|findUnique|findOne|findFirst|get_object_or_404|\.get\(|\.eq\(\s*['"]id['"]|WHERE\s+\w*\.?id\s*=|\.doc\(/i.test(f.text) },
  { n: 3, title: 'API keys in frontend code', rules: ['secret-in-code', 'public-env-secret', 'committed-env-file'],
    ask: 'Do the rules come back clean? A key that ever shipped to the browser or sat in git needs rotating in the provider\'s dashboard, not only deleting.' },
  { n: 4, title: 'Client-side price trust', rules: ['client-price-trusted'],
    ask: 'Is every price, discount, shipping cost and total computed on the server from the product id? Change the price in the browser\'s request and see if the charge follows.',
    lead: (f) => /stripe|paypal|razorpay|lemonsqueezy|paddle|braintree|checkout|paymentIntent|line_items/i.test(f.text) && /price|amount|total/i.test(f.text) },
  { n: 5, title: 'Negative quantities', rules: [],
    ask: 'Is quantity (and every count or amount the user sends) checked as a whole number above zero and below a sane cap, on the server? Send -1, 0, 1.5 and 1000000.',
    lead: (f) => /\b(?:quantity|qty)\b/i.test(f.text) && /req\.body|request\.(?:json|form|data|get_json)|await\s+req\.json|formData|body\.|params/.test(f.text) },
  { n: 6, title: 'Unverified payment webhooks', rules: ['webhook-unverified'],
    ask: 'Does each webhook verify the provider\'s signature on the raw body before acting, and ignore an event id it has already handled?',
    lead: (f) => /webhook/i.test(f.path + (ROUTE.test(f.text) ? f.text.slice(0, 4000) : '')) },
  { n: 7, title: 'Coupon reuse', rules: [],
    ask: 'Is each coupon, promo code, referral or free-trial redemption recorded and checked per user (and in total) inside the same transaction that applies it? Redeem one twice, and twice at the same moment.',
    lead: (f) => /coupon|promo_?code|promoCode|discount_?code|voucher|redeem|referral_?code|gift_?card/i.test(f.text) },
  { n: 8, title: 'Role escalation at signup', rules: ['role-from-request', 'supabase-user-edits-billing', 'supabase-definer-exposed', 'supabase-open-write-policy'],
    ask: 'Can a sign-up or profile update set role, isAdmin, plan or credits? Send them in the request body and see if they stick.',
    lead: (f) => /sign_?up|register|createUser|create_user|auth\.signUp|updateUser|update_profile|updateProfile/i.test(f.text) && ROUTE.test(f.text) },
  { n: 9, title: 'Missing rate limits on login and OTP', rules: ['login-no-rate-limit'],
    ask: 'Are login, sign-up, password reset and OTP limited per IP and per account, and do OTP codes expire after a few wrong tries? Check the host or WAF too: a limit there does not show in the code.',
    lead: (f) => /log-?in|sign-?in|otp|verify-?code|reset-?password|forgot-?password|magic-?link/i.test(f.path) && CODE.test(f.path) },
  { n: 10, title: 'Prompt injection', rules: ['prompt-injection-system', 'hidden-instruction-char'],
    ask: 'Can text a user (or a web page, email or file the model reads) supplies change what the model does? Keep it out of the system prompt, and limit the model\'s tools to what that user may do anyway.',
    lead: (f) => /openai|anthropic|chat\.completions|messages\.create|generateText|streamText|ChatOpenAI|langchain|llamaindex|gemini|groq|ollama/i.test(f.text) },
  { n: 11, title: 'XSS in user fields', rules: ['unsanitized-html'],
    ask: 'Is every user-written field (name, bio, comment, chat message, Markdown) rendered as text, or sanitized after it is turned into HTML? Save <img src=x onerror=alert(1)> in each and view it as another user.' },
  { n: 12, title: 'Unsafe file uploads', rules: ['upload-no-limit', 'upload-unsafe-name', 'public-bucket'],
    ask: 'Are uploads limited in size, checked by content type, renamed on the server, stored outside the web root (or in private object storage), and served as attachments?',
    lead: (f) => /multer|formidable|busboy|request\.files|UploadFile|upload|formData\.get\(\s*['"]file/i.test(f.text) && ROUTE.test(f.text) },
  { n: 13, title: 'Exposed .env or .git', rules: ['committed-env-file', 'env-not-ignored', 'static-serves-root', 'backup-file'],
    ask: 'Request /.env, /.git/config and /.git/HEAD on the live site: all three should be 404. The rules only see what the repository shows.' },
  { n: 14, title: 'SQL injection', rules: ['sql-string-built'],
    ask: 'Do the rules come back clean? Raw queries in an ORM (queryRawUnsafe, .raw(), extra(), text()) and dynamic ORDER BY or column names need a look too.' },
];

// app code by language, to say which languages a checklist item's rules never read. Most security rules know the
// web stacks (JS and TS, Python, some PHP and Ruby); a Go or Rust app that comes back "rules clean" was mostly not looked at.
export const LANGUAGES = [
  ['JavaScript/TypeScript', /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/i, 'x.js'], ['Python', /\.py$/i, 'x.py'], ['Go', /\.go$/i, 'x.go'],
  ['Rust', /\.rs$/i, 'x.rs'], ['Java', /\.java$/i, 'x.java'], ['Kotlin', /\.kts?$/i, 'x.kt'], ['C#', /\.cs$/i, 'x.cs'],
  ['Ruby', /\.rb$/i, 'x.rb'], ['PHP', /\.php$/i, 'x.php'], ['Swift', /\.swift$/i, 'x.swift'], ['Elixir', /\.exs?$/i, 'x.ex'],
  ['Scala', /\.scala$/i, 'x.scala'], ['Dart', /\.dart$/i, 'x.dart'], ['C/C++', /\.(?:c|cc|cpp|cxx|h|hpp)$/i, 'x.c'],
];

// the language's own security scanner, for the code the rules here do not read
const SCANNER = { Go: 'gosec', Ruby: 'Brakeman', Java: 'SpotBugs with find-sec-bugs', Kotlin: 'SpotBugs with find-sec-bugs', PHP: 'Psalm\'s taint analysis', Rust: 'cargo audit', 'C#': 'Security Code Scan' };

/* the languages a scan holds app code in: [{ name, count, probe }], tests, docs and vendored code left out */
export function languagesOf(scanned) {
  const paths = scanned.flatMap((s) => (s.files.tree || s.files).map((f) => f.path)).filter((p) => !NOT_APP.test(p));
  return LANGUAGES.map(([name, re, probe]) => ({ name, probe, count: paths.filter((p) => re.test(p)).length })).filter((l) => l.count);
}

/* the audit sheet for the scanned targets: [{ files, findings }] as the CLI keeps them. rules: the file rules that
   ran, so an item can say which of the scan's languages none of its rules read */
export function auditSheet(scanned, max = 8, rules = []) {
  const findings = scanned.flatMap((s) => s.findings), lines = ['', 'Audit checklist (tellsweep audit; docs/audit.md explains each item)'];
  const langs = languagesOf(scanned), byId = new Map(rules.map((r) => [r.id, r]));
  const reads = (ids, probe) => ids.some((id) => byId.get(id)?.files?.test(probe) && !byId.get(id).pathOnly);
  const codeRules = rules.filter((r) => r.category === 'security' && r.files && !r.pathOnly);
  const best = Math.max(0, ...langs.map((l) => codeRules.filter((r) => r.files.test(l.probe)).length));
  for (const l of langs) {
    const n = codeRules.filter((r) => r.files.test(l.probe)).length;
    if (n < best) lines.push(`  ${l.name} (${l.count} file${l.count === 1 ? '' : 's'}): ${n} of the ${codeRules.length} app security rules read it, so a clean item below says little about that code.${SCANNER[l.name] ? ` Run ${SCANNER[l.name]} too.` : ''}`);
  }
  for (const item of CHECKLIST) {
    const hits = findings.filter((f) => item.rules.includes(f.id));
    // a language none of the item's rules read; an item whose rules read no code at all (file names, settings) is left as it is
    const unread = item.rules.length && langs.some((l) => reads(item.rules, l.probe)) ? langs.filter((l) => !reads(item.rules, l.probe)).map((l) => l.name) : [];
    const status = !item.rules.length ? 'by hand' : hits.length ? `${hits.length} finding${hits.length === 1 ? '' : 's'} above` : unread.length ? `rules clean, but none of them read ${unread.join(' or ')}` : 'rules clean';
    lines.push('', `${String(item.n).padStart(2)}. ${item.title}  [${status}]`);
    if (item.rules.length) lines.push(`    rules: ${item.rules.join(', ')}`);
    lines.push(`    check: ${item.ask}`);
    if (!item.lead) continue;
    const leads = [...new Set(scanned.flatMap((s) => s.files.filter((f) => f.text && CODE.test(f.path) && !NOT_APP.test(f.path) && item.lead(f)).map((f) => (s.prefix && s.prefix !== '.' ? `${s.prefix}/` : '') + f.path)))];
    if (leads.length) lines.push(`    read: ${leads.slice(0, max).join(', ')}${leads.length > max ? ` and ${leads.length - max} more` : ''}`);
  }
  lines.push('', 'A clean rule is not a clean app: the items marked "by hand" and the "check" lines need a person, or a coding agent', 'given docs/audit.md, to read the listed files and try it on the running app.');
  return lines;
}
