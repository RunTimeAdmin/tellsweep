// tellsweep audit: the app security pass (--preset security) plus a 16-item checklist of what to audit in a web app
// before strangers find it: exposed admin routes and cron jobs, IDOR, API keys in frontend code, client-side price trust,
// negative quantities, unverified payment webhooks, coupon reuse, role escalation at signup, missing rate limits on
// login and OTP, prompt injection, XSS in user fields, unsafe file uploads, exposed .env or .git, SQL injection, AI
// routes a stranger can call on your bill, and a database left open to the browser.
//
// Half of that list is patterns a file shows, and rules check those. The other half is business logic (whose order
// is this? can a coupon be used twice? what happens with quantity -3?) that no regex can judge without drowning a
// real repo in false alarms. For those the sheet asks the question and lists the files where the answer lives, as
// leads for a person or a coding agent to read, never as findings. docs/audit.md has the list and an agent prompt.
import { NOT_APP } from './security.mjs';
import { SUPABASE_SQL } from './supabase.mjs';

const CODE = /\.(?:[cm]?[jt]sx?|vue|svelte|astro|py|rb|php|go|java|kt|cs|sql)$/i;
const ROUTE = /\.(?:get|post|put|patch|delete|all)\(\s*['"`]\/|@\w+\.(?:get|post|put|patch|delete|route)\(|export\s+(?:async\s+)?function\s+(?:GET|POST|PUT|PATCH|DELETE)\b|urlpatterns|Route::|@(?:Get|Post|Put|Patch|Delete)Mapping|\bfunc\s+\w+\(\s*w\s+http\.ResponseWriter/;
const AI_ROUTE = /\.chat\.completions\.create\(|\.responses\.create\(|\bmessages\.(?:create|stream)\(|\b(?:streamText|generateText|generateObject|streamObject)\(|\.generateContent(?:Stream)?\(|\bgenerate_content\(|api\.(?:openai|anthropic|groq|mistral|deepseek)\.com\/|generativelanguage\.googleapis\.com\/|openrouter\.ai\/api|ai\.gateway\.lovable\.dev/;

export const CHECKLIST = [
  { n: 1, title: 'Exposed admin routes and cron jobs', rules: ['admin-route-no-auth', 'debug-endpoint-exposed', 'vercel-cron-unauthenticated'],
    ask: 'Does every admin page and admin API check the session and the admin role on the server? Request each one signed out and as a normal user. Request each scheduled job\'s URL too: it should refuse a caller without the secret.',
    lead: (f) => /(?:^|\/)admin\b|['"`]\/(?:api\/)?admin\b/i.test(f.path + (ROUTE.test(f.text) ? f.text : '')) },
  { n: 2, title: 'IDOR (one user reading or changing another\'s records)', rules: [],
    ask: 'Where a route takes a record id (/orders/:id, [id], {id}, ?id=), does the query also filter by the signed-in user or check ownership? Try it with two accounts.',
    lead: (f) => /:\w*id\b|\[\w*id\]|\{\w*id\}|<int:\w*id>|params\.\w*id|params\[['"]\w*id['"]\]|query\.\w*id\b|searchParams\.get\(\s*['"]\w*id['"]\)/i.test(f.text) && /findById|findUnique|findOne|findFirst|get_object_or_404|\.get\(|\.eq\(\s*['"]id['"]|WHERE\s+\w*\.?id\s*=|\.doc\(/i.test(f.text) },
  { n: 3, title: 'API keys in frontend code', rules: ['secret-in-code', 'public-env-secret', 'committed-env-file', 'supabase-service-role-client'],
    ask: 'Do the rules come back clean? A key that ever shipped to the browser or sat in git needs rotating in the provider\'s dashboard, not only deleting. If the source is private, make sure the live site serves no .map files, which hold the original code.' },
  { n: 4, title: 'Client-side price trust', rules: ['client-price-trusted'],
    ask: 'Is every price, discount, shipping cost and total computed on the server from the product id? Change the price in the browser\'s request and see if the charge follows.',
    lead: (f) => /stripe|paypal|razorpay|lemonsqueezy|paddle|braintree|checkout|paymentIntent|line_items/i.test(f.text) && /price|amount|total/i.test(f.text) },
  { n: 5, title: 'Negative quantities', rules: [],
    ask: 'Is quantity (and every count or amount the user sends) checked as a whole number above zero and below a sane cap, on the server? Send -1, 0, 1.5 and 1000000.',
    lead: (f) => /\b(?:quantity|qty)\b/i.test(f.text) && /req\.body|request\.(?:json|form|data|get_json)|await\s+req\.json|formData|body\.|params/.test(f.text) },
  { n: 6, title: 'Unverified payment webhooks', rules: ['webhook-unverified', 'stripe-webhook-parsed-body'],
    ask: 'Does each webhook verify the provider\'s signature on the raw body before acting, and ignore an event id it has already handled?',
    lead: (f) => /webhook/i.test(f.path + (ROUTE.test(f.text) ? f.text.slice(0, 4000) : '')) },
  { n: 7, title: 'Coupon reuse', rules: [],
    ask: 'Is each coupon, promo code, referral or free-trial redemption recorded and checked per user (and in total) inside the same transaction that applies it? Redeem one twice, and twice at the same moment.',
    lead: (f) => /coupon|promo_?code|promoCode|discount_?code|voucher|redeem|referral_?code|gift_?card/i.test(f.text) },
  { n: 8, title: 'Role escalation at signup', rules: ['role-from-request', 'supabase-user-edits-billing', 'supabase-definer-exposed', 'supabase-open-write-policy'],
    ask: 'Can a sign-up or profile update set role, isAdmin, plan or credits? Send them in the request body and see if they stick.',
    lead: (f) => /sign_?up|register|createUser|create_user|auth\.signUp|updateUser|update_profile|updateProfile/i.test(f.text) && ROUTE.test(f.text) },
  { n: 9, title: 'Missing rate limits on login and OTP', rules: ['login-no-rate-limit'],
    ask: 'Are login, sign-up, password reset and OTP limited per IP and per account, and do OTP codes expire after a few wrong tries? Does a reset link work once and expire within the hour, and do sign-in and reset give the same answer whether or not the email has an account? Check the host or WAF too: a limit there does not show in the code.',
    lead: (f) => /log-?in|sign-?in|otp|verify-?code|reset-?password|forgot-?password|magic-?link/i.test(f.path) && CODE.test(f.path) },
  { n: 10, title: 'Prompt injection', rules: ['prompt-injection-system', 'hidden-instruction-char'],
    ask: 'Can text a user (or a web page, email or file the model reads) supplies change what the model does? Keep it out of the system prompt, and limit the model\'s tools to what that user may do anyway.',
    lead: (f) => /openai|anthropic|chat\.completions|messages\.create|generateText|streamText|ChatOpenAI|langchain|llamaindex|gemini|groq|ollama/i.test(f.text) },
  { n: 11, title: 'XSS in user fields', rules: ['unsanitized-html'],
    ask: 'Is every user-written field (name, bio, comment, chat message, Markdown) rendered as text, or sanitized after it is turned into HTML? Save <img src=x onerror=alert(1)> in each and view it as another user.' },
  { n: 12, title: 'Unsafe file uploads', rules: ['upload-no-limit', 'upload-unsafe-name', 'public-bucket'],
    ask: 'Are uploads limited in size, checked by content type, renamed on the server, stored outside the web root (or in private object storage), and served as attachments or from another domain? An SVG or HTML file opened from your own domain runs its scripts as your site.',
    lead: (f) => /multer|formidable|busboy|request\.files|UploadFile|upload|formData\.get\(\s*['"]file/i.test(f.text) && ROUTE.test(f.text) },
  { n: 13, title: 'Exposed .env or .git', rules: ['committed-env-file', 'env-not-ignored', 'static-serves-root', 'backup-file'],
    ask: 'Request /.env, /.git/config and /.git/HEAD on the live site: all three should be 404. The rules only see what the repository shows.' },
  { n: 14, title: 'SQL injection', rules: ['sql-string-built'],
    ask: 'Do the rules come back clean? Raw queries in an ORM (queryRawUnsafe, .raw(), extra(), text()) and dynamic ORDER BY or column names need a look too.' },
  { n: 15, title: 'AI routes anyone can call', rules: ['ai-route-no-auth'],
    ask: 'Signed out, does each route that calls a model refuse? Is each user limited per minute and per day, are input size and output tokens capped on the server (not read from the request), and is there a spending limit at the provider? Assume the system prompt will leak: keep keys and private rules out of it.',
    lead: (f) => AI_ROUTE.test(f.text) && (ROUTE.test(f.text) || /\bserve\(/.test(f.text)) },
  { n: 16, title: 'A database open to the browser', rules: ['supabase-no-rls', 'supabase-open-read-policy', 'supabase-open-write-policy', 'open-database-rules'],
    ask: 'With only the public key from the page, signed out, can you read or change any table or collection? Then as a normal user: do you see only your own rows? A policy of using (true) is row level security turned off, and one "to authenticated" lets in everyone who signs up.',
    note: (files) => {
      const has = (re) => files.some((f) => CODE.test(f.path) && re.test(f.text)), missing = [];
      if (has(/@supabase\/(?:supabase-js|ssr)|from supabase import/) && !files.some((f) => SUPABASE_SQL.test(f.path))) missing.push('Supabase, and no SQL under supabase/ is here: run the Security Advisor in its dashboard');
      if (has(/['"](?:firebase\/(?:firestore|database|storage)|@react-native-firebase\/(?:firestore|database|storage))['"]/) && !files.some((f) => /\.rules(?:\.json)?$/i.test(f.path))) missing.push('Firebase, and no rules file is here: read the Rules tab in its console');
      return missing.length ? `the rules had nothing to read. The code uses ${missing.join('; it also uses ')}` : null;
    } },
];

const FOOTER = ['A clean rule is not a clean app: the items marked "by hand" and the "check" lines need a person, or a coding agent', 'given docs/audit.md, to read the listed files and try it on the running app.'];
const PAGE = /\.(?:html?|mjml|hbs|handlebars|ejs|njk|liquid|erb|pug|twig)$/i;

// tellsweep audit --compliance: six items from a common list of legal risks in a web app. Three have rules; the
// other three turn on facts a repository can't show (who the site is for, what the page around a button says, a
// filing with the Copyright Office), so they are questions with files to read. Engineering triage, not legal advice.
const SIGNUP = /sign_?up|register|createUser|create_user|auth\.signUp|createAccount|create_account/i;
const UPLOAD = /multer|formidable|busboy|request\.files|UploadFile|upload|formData\.get\(\s*['"]file|createSignedUploadUrl|\.storage\.from\(/i;
const SUBSCRIBE = /mode\s*:\s*['"]subscription['"]|mode=['"]subscription['"]|\brecurring\s*:\s*\{|subscriptions\.create|createSubscription|subscription_data|billing_cycle|variant_id[\s\S]{0,200}subscription|PaddleBilling|paddle\.Checkout/i;
const SUBSCRIBE_BUTTON = />\s*(?:start (?:your )?(?:free )?trial|subscribe(?: now)?|upgrade(?: to \w+)?|go pro|get pro|choose (?:this )?plan|start (?:this )?plan)\s*</i;
// a price on the page: a subscribe button with none is a newsletter or push-notification signup
const PRICE = /[$€£]\s?\d|\d\s?(?:USD|EUR|GBP)\b/;
const RENEWAL = /renew|until (?:you )?cancel|recurring|cancel any ?time|billed (?:monthly|annually|yearly|every)|per (?:month|year)|\/\s*(?:mo|month|yr|year)\b/i;
// replay and heatmap scripts; case matters, so minified code's H.INIT is not Highlight's H.init(
const REPLAY = /static\.hotjar\.com|@hotjar\/browser|\bhj\(\s*['"]|@fullstory\/browser|fullstory\.com\/s\/fs\.js|\bLogRocket\.init\(|clarity\.ms\/tag|@microsoft\/clarity|\bposthog\.init\(|replayIntegration\(|new\s+(?:Sentry\.)?Replay\(|sessionReplaySampleRate|@openreplay\/tracker|\bH\.init\(|highlight\.run|cdn\.mouseflow\.com|smartlook\.(?:init|com)|\brrweb\b/;
export const COMPLIANCE = [
  { n: 'C1', title: 'Google Fonts loaded from Google (GDPR)', rules: ['google-fonts-remote'],
    ask: 'Are all fonts served from your own domain? A font from fonts.googleapis.com sends each EU visitor\'s IP address to Google before consent. Check the live page\'s network tab too: a theme or plugin can add one the repo does not show.' },
  { n: 'C2', title: 'Session replay recording inputs without consent (California CIPA)', rules: ['session-replay-unmasked'],
    ask: 'Does the replay or heatmap script load only after the visitor agrees, with inputs masked? Most tools mask by default, and their dashboards can turn it off: check the project settings as well as the code.',
    lead: (f) => REPLAY.test(f.text), pages: true },
  { n: 'C3', title: 'Marketing email without unsubscribe or postal address (CAN-SPAM)', rules: ['marketing-email-no-unsubscribe'],
    ask: 'Does every marketing email carry a working unsubscribe link, your postal address and a List-Unsubscribe header, and are opt-outs honored within 10 business days? Receipts and password resets are exempt; newsletters, promos and product updates are not.',
    lead: (f) => /resend\.emails\.send|resend\.broadcasts|sgMail\.send(?:Multiple)?\b|\.sendMail\(|mg\.messages\.create|mailgun|postmark|sendEmailWithTemplate|SendEmailCommand|SendBulkTemplatedEmail|@sendgrid|mailchimp|brevo|sendinblue|loops\.so|ConvertKit|beehiiv/i.test(f.text) },
  { n: 'C4', title: 'Renewal terms not shown next to the checkout button (California auto-renewal law)', rules: [],
    ask: 'Next to each subscribe or start-trial button, does the page say the price, how often it bills, that it renews until cancelled, and how to cancel, before the visitor agrees? Since July 2025 California also wants express consent to those terms and an online way to cancel. Stripe\'s hosted Checkout alone is not enough: the terms belong on your page by the button.',
    lead: (f) => SUBSCRIBE.test(f.text) || (SUBSCRIBE_BUTTON.test(f.text) && PRICE.test(f.text) && !RENEWAL.test(f.text)), pages: true },
  { n: 'C5', title: 'Age at signup (COPPA)', rules: [],
    ask: 'Who is the site for? COPPA applies when it is aimed at children under 13, or you learn a user is under 13; a general-audience site has no duty to ask age. If it applies, get verifiable parental consent before collecting anything. If you do ask, ask neutrally (a birth date, not "Are you 13 or older?") and do not let the visitor go back and change it.',
    lead: (f) => SIGNUP.test(f.text) && ROUTE.test(f.text) },
  { n: 'C6', title: 'DMCA agent for user uploads', rules: [],
    ask: 'If users can upload or post content, is a DMCA agent designated with the US Copyright Office (dmca.copyright.gov, renewed every 3 years) and named on the site with a takedown address, and is there a repeat-infringer policy? The filing happens outside the code; the files below are where uploads come in.',
    lead: (f) => UPLOAD.test(f.text) && ROUTE.test(f.text),
    note: (files) => files.some((f) => CODE.test(f.path) && UPLOAD.test(f.text) && ROUTE.test(f.text)) && !files.some((f) => /\bDMCA\b|copyright agent|designated agent/i.test(f.text)) ? 'uploads come in, and no file here mentions DMCA or a copyright agent' : null },
];
export const COMPLIANCE_TITLE = 'Compliance checklist (tellsweep audit --compliance; engineering triage, not legal advice; docs/audit.md)';
export const COMPLIANCE_FOOTER = ['Whether a law applies turns on facts the code does not show: where your visitors are, who the site is for, what you', 'send. A clean item is not a legal opinion; ask a lawyer about anything the sheet raises.'];

// app code by language, to say which languages a checklist item's rules never read. Most security rules know the
// web stacks (JS and TS, Python, some PHP and Ruby); a Go or Rust app that comes back "rules clean" was mostly not looked at.
export const LANGUAGES = [
  ['JavaScript/TypeScript', /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/i, 'x.js'], ['Python', /\.py$/i, 'x.py'], ['Go', /\.go$/i, 'x.go'],
  ['Rust', /\.rs$/i, 'x.rs'], ['Java', /\.java$/i, 'x.java'], ['Kotlin', /\.kts?$/i, 'x.kt'], ['C#', /\.cs$/i, 'x.cs'],
  ['Ruby', /\.rb$/i, 'x.rb'], ['PHP', /\.php$/i, 'x.php'], ['Swift', /\.swift$/i, 'x.swift'], ['Elixir', /\.exs?$/i, 'x.ex'],
  ['Scala', /\.scala$/i, 'x.scala'], ['Dart', /\.dart$/i, 'x.dart'], ['C/C++', /\.(?:c|cc|cpp|cxx|h|hpp)$/i, 'x.c'],
  ['Solidity', /\.sol$/i, 'x.sol'],
];

// the language's own security scanner, for the code the rules here do not read
const SCANNER = { Go: 'gosec', Ruby: 'Brakeman', Java: 'SpotBugs with find-sec-bugs', Kotlin: 'SpotBugs with find-sec-bugs', PHP: 'Psalm\'s taint analysis', Rust: 'cargo audit', 'C#': 'Security Code Scan', Solidity: 'Slither' };

/* the languages a scan holds app code in: [{ name, count, probe }], tests, docs and vendored code left out */
export function languagesOf(scanned) {
  const paths = scanned.flatMap((s) => (s.files.tree || s.files).map((f) => f.path)).filter((p) => !NOT_APP.test(p));
  return LANGUAGES.map(([name, re, probe]) => ({ name, probe, count: paths.filter((p) => re.test(p)).length })).filter((l) => l.count);
}

const languageNote = (l, n, of) => `${l.name} (${l.count} file${l.count === 1 ? '' : 's'}): ${n} of the ${of} app security rules read it, so a clean item below says little about that code.${SCANNER[l.name] ? ` Run ${SCANNER[l.name]} too.` : ''}`;

/* the languages the security rules read little or nothing of, as sentences */
export function languageNotes(scanned, rules = []) {
  const langs = languagesOf(scanned), codeRules = rules.filter((r) => r.category === 'security' && r.files && !r.pathOnly);
  const read = (l) => codeRules.filter((r) => r.files.test(l.probe)).length, best = Math.max(0, ...langs.map(read));
  // a repository of only contracts or only Go has no better-read language to compare with, so few rules count too
  return langs.filter((l) => read(l) < best || read(l) <= codeRules.length / 4).map((l) => languageNote(l, read(l), codeRules.length));
}

/* each checklist item for the scanned targets ([{ files, findings }] as the CLI keeps them): { id, title, status,
   findings, rules, check, unread, note, read }. rules: the file rules that ran, so an item can say which of the scan's
   languages none of its rules read. status: 'findings' (its rules found something), 'clean', 'partly read' (clean, and
   none of its rules read one of the languages here, named in unread) or 'by hand' (no rule covers it) */
export function auditItems(scanned, rules = [], list = CHECKLIST) {
  const findings = scanned.flatMap((s) => s.findings), langs = languagesOf(scanned), byId = new Map(rules.map((r) => [r.id, r]));
  const reads = (ids, probe) => ids.some((id) => byId.get(id)?.files?.test(probe) && !byId.get(id).pathOnly);
  return list.map((item) => {
    const hits = findings.filter((f) => item.rules.includes(f.id)).length;
    // a language none of the item's rules read; an item whose rules read no code at all (file names, settings) is left as it is
    // (nor Solidity: XSS and login limits are not questions about a contract, and the note at the top covers it)
    const unread = item.rules.length && langs.some((l) => reads(item.rules, l.probe)) ? langs.filter((l) => l.name !== 'Solidity' && !reads(item.rules, l.probe)).map((l) => l.name) : [];
    const status = !item.rules.length ? 'by hand' : hits ? 'findings' : unread.length ? 'partly read' : 'clean';
    // a note on what the whole scan shows (or lacks) for this item, such as uploads with no DMCA page anywhere
    const note = item.note?.(scanned.flatMap((s) => s.files.filter((f) => f.text && !NOT_APP.test(f.path)))) || null;
    const readable = item.pages ? (p) => CODE.test(p) || PAGE.test(p) : (p) => CODE.test(p);
    const read = item.lead ? [...new Set(scanned.flatMap((s) => s.files.filter((f) => f.text && readable(f.path) && !NOT_APP.test(f.path) && item.lead(f)).map((f) => (s.prefix && s.prefix !== '.' ? `${s.prefix}/` : '') + f.path)))] : [];
    return { id: String(item.n), title: item.title, status, findings: hits, rules: item.rules, check: item.ask, unread, note, read };
  });
}

/* the same as text, for the report a person reads; max: how many files to name under each item */
export function auditSheet(scanned, max = 8, rules = [], { list = CHECKLIST, title = 'Audit checklist (tellsweep audit; docs/audit.md explains each item)', footer = FOOTER } = {}) {
  const lines = ['', title];
  // the language note is about the security rules; the compliance sheet that follows would only repeat it
  if (list === CHECKLIST) for (const note of languageNotes(scanned, rules)) lines.push(`  ${note}`);
  for (const x of auditItems(scanned, rules, list)) {
    const status = { 'by hand': 'by hand', findings: `${x.findings} finding${x.findings === 1 ? '' : 's'} above`, 'partly read': `rules clean, but none of them read ${x.unread.join(' or ')}`, clean: 'rules clean' }[x.status];
    lines.push('', `${x.id.padStart(2)}. ${x.title}  [${status}]`);
    if (x.rules.length) lines.push(`    rules: ${x.rules.join(', ')}`);
    lines.push(`    check: ${x.check}`);
    if (x.note) lines.push(`    note: ${x.note}`);
    if (x.read.length) lines.push(`    read: ${x.read.slice(0, max).join(', ')}${x.read.length > max ? ` and ${x.read.length - max} more` : ''}`);
  }
  lines.push('', ...footer);
  return lines;
}
