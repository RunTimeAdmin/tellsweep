// The app security rules (category 'security', --preset security): for each, what it catches and a near miss it
// leaves alone. docs/security.md maps them to the checklist they come from.
// tellsweep-ok-file sql-string-built unsanitized-html cors-wildcard insecure-cookie weak-password-hash jwt-no-expiry upload-no-limit open-database-rules supabase-no-rls supabase-definer-exposed supabase-user-edits-billing supabase-open-write-policy public-bucket webhook-unverified stack-trace-response debug-mode-on tls-verify-off secret-in-log env-not-ignored no-security-headers signing-key-in-code allowed-hosts-wildcard debug-endpoint-exposed nginx-alias-traversal client-price-trusted role-from-request login-no-rate-limit admin-route-no-auth static-serves-root upload-unsafe-name prompt-injection-system ai-route-no-auth supabase-service-role-client stripe-webhook-parsed-body vercel-cron-unauthenticated public-env-secret supabase-open-read-policy: the tests feed these examples to the rules
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lintFiles, fileRules } from '../src/engine.mjs';

const found = (files) => lintFiles(files, { rules: fileRules }).map((f) => f.id); // every rule, the security ones included
const has = (path, text, id, more = []) => { const f = found([{ path, text }, ...more]); assert.ok(f.includes(id), `expected ${id} in ${path}: ${JSON.stringify(text)}, got ${f.join(', ') || 'nothing'}`); };
const hasNot = (path, text, id, more = []) => assert.ok(!found([{ path, text }, ...more]).includes(id), `did not expect ${id} in ${path}: ${JSON.stringify(text)}`);

test('sql-string-built', () => {
  has('src/db.js', 'const r = await db.query(`SELECT * FROM users WHERE email = \'${email}\'`);', 'sql-string-built');
  has('src/db.js', 'const q = "SELECT * FROM users WHERE id = " + req.params.id;', 'sql-string-built');
  has('app.py', 'cursor.execute(f"SELECT * FROM users WHERE name = \'{name}\'")', 'sql-string-built');
  has('app.py', 'cursor.execute("SELECT * FROM users WHERE name = \'%s\'" % name)', 'sql-string-built');
  has('main.go', 'rows, _ := db.Query(fmt.Sprintf("SELECT * FROM users WHERE name = \'%s\'", name))', 'sql-string-built');
  has('src/db.ts', 'await prisma.$queryRawUnsafe(`SELECT * FROM "User" WHERE id = ${id}`);', 'sql-string-built');
  hasNot('src/db.js', 'const r = await sql`SELECT * FROM users WHERE id = ${id}`;', 'sql-string-built'); // tagged: parameters
  hasNot('src/db.js', 'const r = await db.query(`SELECT * FROM users WHERE id IN (${placeholders})`, ids);', 'sql-string-built');
  hasNot('app.py', 'cursor.execute("SELECT * FROM users WHERE name = %s", (name,))', 'sql-string-built');
  hasNot('app.py', 'cursor.execute("DELETE FROM %s WHERE expires < %%s" % table, [now])', 'sql-string-built'); // a table name
  hasNot('test/db.test.js', 'db.query(`SELECT * FROM t WHERE id = ${id}`)', 'sql-string-built');
  // a value the code chose itself: an allow-list lookup with a literal fallback, an item of a CONSTANT list
  hasNot('src/queries.js', "const rangeMap = {\n  '1h': '1 hour',\n  '24h': '24 hours',\n};\nconst interval = rangeMap[range] || '1 hour';\nconst sql = `SELECT * FROM snapshots WHERE ts >= NOW() - INTERVAL '${interval}'`;\nawait query(sql);", 'sql-string-built');
  has('src/queries.js', "const rangeMap = { a: req.query.a };\nconst interval = rangeMap[range] || '1 hour';\nconst sql = `SELECT * FROM t WHERE x = '${interval}'`;\nawait query(sql);", 'sql-string-built'); // a map with a value from the request
  hasNot('scripts/loadtest/seed.ts', "const DIRECTORY = [{ sourceId: 'a', rows: 5 }];\nfor (const entry of DIRECTORY) {\n  await conn.query(`INSERT INTO t (a) SELECT '${entry.sourceId}' FROM seq WHERE n < ${entry.rows}`);\n}", 'sql-string-built');
  has('src/import.ts', "for (const entry of rows) {\n  await conn.query(`INSERT INTO t (a) SELECT '${entry.sourceId}'`);\n}", 'sql-string-built');
});

test('unsanitized-html', () => {
  has('src/Post.jsx', '<div dangerouslySetInnerHTML={{ __html: post.body }} />', 'unsanitized-html');
  has('src/Post.vue', '<div v-html="comment.text"></div>', 'unsanitized-html');
  has('src/Post.svelte', '<p>{@html message.content}</p>', 'unsanitized-html');
  hasNot('src/Seo.jsx', '<script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />', 'unsanitized-html');
  hasNot('src/Post.jsx', 'import DOMPurify from "dompurify";\n<div dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(post.body) }} />', 'unsanitized-html');
  hasNot('src/Icon.jsx', '<span dangerouslySetInnerHTML={{ __html: icon.svg }} />', 'unsanitized-html');
});

test('cors-wildcard', () => {
  has('server.js', "import cors from 'cors';\napp.use(cors());", 'cors-wildcard');
  has('server.js', "app.use(cors({ origin: '*' }));", 'cors-wildcard');
  has('server.js', "res.setHeader('Access-Control-Allow-Origin', '*');", 'cors-wildcard');
  has('server.js', 'app.use(cors({ origin: true, credentials: true }));', 'cors-wildcard');
  has('main.py', 'app.add_middleware(CORSMiddleware, allow_origins=["*"])', 'cors-wildcard');
  has('app.py', 'from flask_cors import CORS\nCORS(app)', 'cors-wildcard');
  has('vercel.json', '{"headers":[{"source":"/api/(.*)","headers":[{"key":"Access-Control-Allow-Origin","value":"*"}]}]}', 'cors-wildcard');
  hasNot('server.js', "import cors from 'cors';\napp.use(cors({ origin: ['https://tequi.la'] }));", 'cors-wildcard');
  hasNot('main.py', 'app.add_middleware(CORSMiddleware, allow_origins=["https://tequi.la"])', 'cors-wildcard');
  hasNot('server.js', 'const cors = () => {};\ncors();', 'cors-wildcard'); // not the cors package
});

test('insecure-cookie', () => {
  has('auth.js', "res.cookie('token', t, { maxAge: 1000 });", 'insecure-cookie');
  has('auth.js', "res.cookie('theme', 'dark', { secure: false });", 'insecure-cookie');
  has('server.js', "app.use(session({ secret: s, cookie: { secure: false } }));", 'insecure-cookie');
  has('login.js', 'document.cookie = `token=${jwt}; path=/`;', 'insecure-cookie');
  has('app/settings.py', 'SESSION_COOKIE_SECURE = False\n', 'insecure-cookie');
  has('views.py', "resp.set_cookie('session_id', sid)", 'insecure-cookie');
  hasNot('auth.js', "res.cookie('token', t, { httpOnly: true, secure: true, sameSite: 'lax' });", 'insecure-cookie');
  hasNot('auth.js', "res.cookie('token', t, { httpOnly: true, secure: process.env.NODE_ENV === 'production' });", 'insecure-cookie');
  hasNot('auth.js', "res.cookie('theme', 'dark');", 'insecure-cookie'); // not a login cookie
  hasNot('auth.js', "res.cookie('XSRF-TOKEN', req.csrfToken());", 'insecure-cookie'); // must be readable by script
  hasNot('http.py', 'def set_cookie(self, key, value="", secure=False): pass', 'insecure-cookie'); // a definition
  // httpOnly from an options object spread in, as many levels as the file defines
  hasNot('routes/auth.js', "const BASE = { httpOnly: true, secure: true };\nconst ACCESS = { ...BASE, sameSite: 'lax' };\nres.cookie('cs_access', t, { ...ACCESS, maxAge: 900 });", 'insecure-cookie');
  has('routes/auth.js', "const BASE = { secure: true };\nres.cookie('session', t, { ...BASE, maxAge: 900 });", 'insecure-cookie');
  // a CSRF double-submit cookie is read by the page's script on purpose
  hasNot('routes/auth.js', "res.cookie(csrfCookieName, csrfToken, { ...settings, httpOnly: false });", 'insecure-cookie');
  hasNot('app/auth.py', "response.set_cookie(key=CSRF_COOKIE, value=csrf_token, httponly=False, secure=True)", 'insecure-cookie');
  has('routes/auth.js', "res.cookie('csrf', t, { httpOnly: false, secure: false });", 'insecure-cookie'); // still sent over plain HTTP
});

test('weak-password-hash', () => {
  has('auth.js', "const h = crypto.createHash('sha256').update(password).digest('hex');", 'weak-password-hash');
  has('auth.js', 'const h = CryptoJS.SHA256(req.body.password).toString();', 'weak-password-hash');
  has('auth.py', 'h = hashlib.md5(password.encode()).hexdigest()', 'weak-password-hash');
  has('auth.js', 'const stored = btoa(password);', 'weak-password-hash');
  hasNot('auth.js', 'const h = await bcrypt.hash(password, 12);', 'weak-password-hash');
  hasNot('auth.py', "dk = hashlib.pbkdf2_hmac('sha256', password.encode(), salt, 600000)", 'weak-password-hash');
  hasNot('etag.js', "const etag = crypto.createHash('sha1').update(body).digest('hex');", 'weak-password-hash');
  // SHA-256 as a pre-hash into bcrypt, and SHA-1 for the Have I Been Pwned range API, are not storage
  hasNot('webapp/users.py', 'import bcrypt\n\ndef _prepare_password_for_bcrypt(password: str) -> bytes:\n    digest = hashlib.sha256(password.encode("utf-8")).digest()\n    return base64.b64encode(digest)\n', 'weak-password-hash');
  hasNot('src/hash.js', "const h = await bcrypt.hash(crypto.createHash('sha256').update(password).digest('base64'), 12);", 'weak-password-hash');
  hasNot('src/pwned.js', "const sha1 = crypto.createHash('sha1').update(password).digest('hex');\nawait fetch(`https://api.pwnedpasswords.com/range/${sha1.slice(0, 5)}`);", 'weak-password-hash');
  // NodeBB 1.18: the password replaced by its SHA-512, which a worker then hashes with bcrypt
  hasNot('src/password.js', "const bcrypt = require('bcryptjs');\nexports.hash = async function (rounds, password) {\n\tpassword = crypto.createHash('sha512').update(password).digest('hex');\n\treturn await forkChildAsync({ type: 'hash', rounds, password });\n};\n", 'weak-password-hash');
  has('src/password.js', "import bcrypt from 'bcryptjs';\nfunction save(user, password) {\n  user.stored = crypto.createHash('sha512').update(password).digest('hex');\n", 'weak-password-hash'); // stored, not handed on
  has('app.py', 'import bcrypt\n\ndef save(user, password):\n    user.pw = hashlib.sha256(password.encode()).hexdigest()\n', 'weak-password-hash'); // bcrypt imported, not used
});

test('jwt-no-expiry', () => {
  has('auth.js', 'const t = jwt.sign({ id: user.id }, process.env.JWT_SECRET);', 'jwt-no-expiry');
  has('auth.py', 'import jwt\ntoken = jwt.encode({"sub": user.id}, SECRET, algorithm="HS256")', 'jwt-no-expiry');
  has('auth.ts', "const t = await new SignJWT({ sub }).setProtectedHeader({ alg: 'HS256' }).sign(key);", 'jwt-no-expiry');
  hasNot('auth.js', "const t = jwt.sign({ id: user.id }, process.env.JWT_SECRET, { expiresIn: '1h' });", 'jwt-no-expiry');
  hasNot('auth.py', 'import jwt\npayload = {"sub": uid, "exp": now + timedelta(hours=1)}\ntoken = jwt.encode(payload, SECRET)', 'jwt-no-expiry');
  hasNot('auth.ts', "const t = await new SignJWT({ sub }).setExpirationTime('2h').sign(key);", 'jwt-no-expiry');
});

test('upload-no-limit', () => {
  has('upload.js', "import multer from 'multer';\nconst upload = multer({ dest: 'uploads/' });", 'upload-no-limit');
  has('upload.js', "const multer = require('multer');\nconst upload = multer();", 'upload-no-limit');
  hasNot('upload.js', "import multer from 'multer';\nconst upload = multer({ storage, limits: { fileSize: 5e6 } });", 'upload-no-limit');
});

test('open-database-rules', () => {
  const rules = (body) => `rules_version = '2';\nservice cloud.firestore {\n  match /databases/{database}/documents {\n${body}\n  }\n}\n`;
  has('firestore.rules', rules('    match /{document=**} {\n      allow read, write: if request.time < timestamp.date(2026, 1, 1);\n    }'), 'open-database-rules');
  has('firestore.rules', rules('    match /orders/{id} {\n      allow write: if true;\n    }'), 'open-database-rules');
  has('firestore.rules', rules('    match /{document=**} {\n      allow read: if true;\n    }'), 'open-database-rules');
  has('database.rules.json', '{ "rules": { ".read": true, ".write": true } }', 'open-database-rules');
  hasNot('firestore.rules', rules('    match /posts/{id} {\n      allow read: if true;\n      allow write: if request.auth != null && request.auth.uid == resource.data.owner;\n    }'), 'open-database-rules');
  has('database.rules.json', '{ "rules": { ".read": "now < 1767225600000", ".write": "now < 1767225600000" } }', 'open-database-rules'); // test mode
  has('database.rules.json', '{ "rules": { "users": { "$uid": { ".read": "auth.uid === $uid" } }, ".read": true } }', 'open-database-rules');
  hasNot('database.rules.json', '{ "rules": { "posts": { ".read": true }, "users": { "$uid": { ".read": "auth.uid === $uid && now < 1767225600000" } } } }', 'open-database-rules'); // one public path
});

test('supabase-no-rls', () => {
  has('supabase/migrations/001_init.sql', 'create table public.profiles (id uuid primary key);', 'supabase-no-rls');
  has('supabase/migrations/002.sql', 'alter table todos disable row level security;', 'supabase-no-rls');
  const enable = { path: 'supabase/migrations/002_rls.sql', text: 'alter table public.profiles enable row level security;' };
  hasNot('supabase/migrations/001_init.sql', 'create table public.profiles (id uuid primary key);', 'supabase-no-rls', [enable]);
  hasNot('supabase/migrations/001_init.sql', 'create table private.audit (id int);', 'supabase-no-rls'); // not served
  hasNot('db/schema.sql', 'create table profiles (id int);', 'supabase-no-rls'); // not a Supabase project
});

test('supabase-definer-exposed', () => {
  const grant = "create or replace function grant_credits(p_user_id uuid, p_amount int)\nreturns int\nlanguage plpgsql\nsecurity definer\nset search_path = public\nas $$\nbegin\n  update user_billing set credits = credits + p_amount where user_id = p_user_id;\n  return 1;\nend;\n$$;";
  has('supabase/migrations/002_billing.sql', grant, 'supabase-definer-exposed');
  // revoked from both browser roles, in a later migration
  hasNot('supabase/migrations/002_billing.sql', grant, 'supabase-definer-exposed', [{ path: 'supabase/migrations/009_revoke.sql', text: 'revoke execute on function public.grant_credits(uuid, int) from public, anon, authenticated;\ngrant execute on function public.grant_credits(uuid, int) to service_role;' }]);
  // revoked from public only: Supabase grants anon and authenticated by name, so it is still callable
  has('supabase/migrations/002_billing.sql', grant + '\nrevoke all on function grant_credits(uuid, int) from public;', 'supabase-definer-exposed');
  hasNot('supabase/migrations/002_billing.sql', grant.replace('begin\n', "begin\n  if auth.role() <> 'service_role' then raise exception 'no'; end if;\n"), 'supabase-definer-exposed'); // checks the caller
  hasNot('supabase/migrations/001.sql', "create function handle_new_user() returns trigger language plpgsql security definer as $$\nbegin\n  insert into profiles (id) values (new.id);\n  return new;\nend;\n$$;", 'supabase-definer-exposed'); // a trigger
  hasNot('supabase/migrations/001.sql', "create function leaderboard() returns setof scores language sql security definer as $$ select * from scores order by points desc limit 10 $$;", 'supabase-definer-exposed'); // reads only
  hasNot('supabase/migrations/001.sql', grant.replace('security definer\n', ''), 'supabase-definer-exposed'); // security invoker: RLS applies
  hasNot('supabase/migrations/001.sql', grant.replace('function grant_credits', 'function private.grant_credits'), 'supabase-definer-exposed'); // not served
});

test('supabase-user-edits-billing', () => {
  const table = { path: 'supabase/migrations/001_billing.sql', text: 'create table user_billing (\n  user_id uuid primary key,\n  credits_balance int not null default 0,\n  subscription_tier text default \'free\'\n);\nalter table user_billing enable row level security;' };
  has('supabase/migrations/002_policies.sql', 'create policy "Users update own billing"\n  on user_billing for update\n  using (user_id = auth.uid());', 'supabase-user-edits-billing', [table]);
  hasNot('supabase/migrations/002_policies.sql', 'create policy "Users view own billing"\n  on user_billing for select\n  using (user_id = auth.uid());', 'supabase-user-edits-billing', [table]); // read only
  const profiles = { path: 'supabase/migrations/001_profiles.sql', text: 'create table profiles (id uuid primary key, display_name text, role text default \'user\');' };
  has('supabase/migrations/002_policies.sql', 'create policy "own profile" on profiles for update using (auth.uid() = id);', 'supabase-user-edits-billing', [profiles]);
  // a trigger that refuses a change to the role, or a column grant, closes it
  hasNot('supabase/migrations/002_policies.sql', 'create policy "own profile" on profiles for update using (auth.uid() = id);\ncreate function keep_role() returns trigger language plpgsql as $$\nbegin\n  if new.role is distinct from old.role then raise exception \'no\'; end if;\n  return new;\nend;\n$$;', 'supabase-user-edits-billing', [profiles]);
  hasNot('supabase/migrations/002_policies.sql', 'create policy "own profile" on profiles for update using (auth.uid() = id);\nrevoke update on profiles from authenticated;\ngrant update (display_name) on profiles to authenticated;', 'supabase-user-edits-billing', [profiles]);
  const trips = { path: 'supabase/migrations/001_trips.sql', text: 'create table trips (id uuid primary key, user_id uuid, plan text);' };
  hasNot('supabase/migrations/002_policies.sql', 'create policy "own trips" on trips for update using (auth.uid() = user_id);', 'supabase-user-edits-billing', [trips]); // a trip's plan is not a paid plan
  hasNot('supabase/migrations/002_policies.sql', 'create policy "server" on user_billing for update to service_role using (true);', 'supabase-user-edits-billing', [table]);
});

test('supabase-open-write-policy', () => {
  has('supabase/migrations/002.sql', 'create policy "Service role inserts payments"\n  on payments for insert\n  with check (true);', 'supabase-open-write-policy');
  has('supabase/migrations/002.sql', 'create policy "Service role full access" on agent_questions for all using (true) with check (true);', 'supabase-open-write-policy');
  has('supabase/migrations/002.sql', 'create policy "anyone" on orders for insert to authenticated with check (true);', 'supabase-open-write-policy'); // a money table
  hasNot('supabase/migrations/002.sql', 'create policy "Service role inserts payments" on payments for insert to service_role with check (true);', 'supabase-open-write-policy');
  hasNot('supabase/migrations/002.sql', 'create policy "Anyone can send a message" on contact_messages for insert with check (true);', 'supabase-open-write-policy'); // a contact form
  hasNot('supabase/migrations/002.sql', 'create policy "Public read" on payments for select using (true);', 'supabase-open-write-policy'); // reads are another question
  // a later migration that drops it
  hasNot('supabase/migrations/002.sql', 'create policy "Service role inserts payments" on payments for insert with check (true);', 'supabase-open-write-policy', [{ path: 'supabase/migrations/003.sql', text: 'drop policy "Service role inserts payments" on payments;' }]);
});

test('public-bucket', () => {
  has('storage.js', "await supabase.storage.createBucket('uploads', { public: true });", 'public-bucket');
  has('supabase/migrations/003.sql', "insert into storage.buckets (id, name, public) values ('avatars', 'avatars', true);", 'public-bucket');
  has('infra/main.tf', 'resource "aws_s3_bucket_acl" "a" {\n  acl = "public-read"\n}', 'public-bucket');
  hasNot('storage.js', "await supabase.storage.createBucket('uploads', { public: false });", 'public-bucket');
  hasNot('supabase/migrations/003.sql', "insert into storage.buckets (id, name, public) values ('docs', 'docs', false);", 'public-bucket');
});

test('webhook-unverified', () => {
  const handler = "export async function POST(req) {\n  const event = await req.json();\n  if (event.type === 'checkout.session.completed') await grantAccess(event);\n}";
  has('app/api/stripe/route.js', handler, 'webhook-unverified');
  has('server.js', "app.post('/gh', (req, res) => { if (req.headers['x-github-event'] === 'push') deploy(req.body); });", 'webhook-unverified');
  hasNot('app/api/stripe/route.js', handler.replace('await req.json()', 'stripe.webhooks.constructEvent(await req.text(), req.headers.get("stripe-signature"), secret)'), 'webhook-unverified');
  // verified in another file of the project
  hasNot('app/api/stripe/route.js', handler, 'webhook-unverified', [{ path: 'lib/stripe.js', text: 'export const verify = (b, s) => stripe.webhooks.constructEvent(b, s, secret);' }]);
  has('supabase/functions/hook/index.ts', 'async function verifyWebhookSignature(provider: string, payload: string): Promise<boolean> {\n  // In production, implement proper verification\n  console.log("not implemented");\n  return true;\n}', 'webhook-unverified');
  has('hooks.py', 'def verify_signature(payload, sig):\n    # TODO\n    return True\n', 'webhook-unverified');
  hasNot('hooks.py', 'def verify_signature(payload, sig):\n    return hmac.compare_digest(sign(payload), sig)\n', 'webhook-unverified');
  hasNot('src/types.ts', "type T = 'checkout.session.completed' | 'invoice.paid';", 'webhook-unverified'); // reads no request
});

test('stack-trace-response', () => {
  has('server.js', 'app.use((err, req, res, next) => res.status(500).json({ error: err.message, stack: err.stack }));', 'stack-trace-response');
  has('app/api/x/route.ts', 'return NextResponse.json({ error: e.stack }, { status: 500 });', 'stack-trace-response');
  has('views.py', 'return jsonify({"error": traceback.format_exc()}), 500', 'stack-trace-response');
  hasNot('server.js', "res.status(500).json({ error: err.message, stack: process.env.NODE_ENV === 'development' ? err.stack : undefined });", 'stack-trace-response');
  hasNot('server.js', 'console.error(err.stack); res.status(500).json({ error: "Something failed" });', 'stack-trace-response');
});

test('debug-mode-on', () => {
  has('app.py', "from flask import Flask\napp = Flask(__name__)\nif __name__ == '__main__':\n    app.run(debug=True)", 'debug-mode-on');
  has('mysite/settings.py', "DEBUG = True\nALLOWED_HOSTS = []\nINSTALLED_APPS = []\n", 'debug-mode-on');
  hasNot('app.py', "from flask import Flask\napp.run(debug=os.environ.get('FLASK_DEBUG') == '1')", 'debug-mode-on');
  hasNot('mysite/settings/dev.py', 'from .base import *\nDEBUG = True\n', 'debug-mode-on');
});

test('tls-verify-off', () => {
  has('client.js', 'const agent = new https.Agent({ rejectUnauthorized: false });', 'tls-verify-off');
  has('index.js', "process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0';", 'tls-verify-off');
  has('fetch.py', 'r = requests.get(url, verify=False)', 'tls-verify-off');
  has('main.go', 'tr := &http.Transport{TLSClientConfig: &tls.Config{InsecureSkipVerify: true}}', 'tls-verify-off');
  hasNot('fetch.py', 'r = requests.get(url, verify="/etc/ssl/ca.pem")', 'tls-verify-off');
});

test('secret-in-log', () => {
  has('auth.js', "console.log('login', email, password);", 'secret-in-log');
  has('auth.js', 'console.log(`token: ${accessToken}`);', 'secret-in-log');
  has('ai.js', 'console.log("key", process.env.OPENAI_API_KEY);', 'secret-in-log');
  has('auth.py', 'logger.info(f"api key is {api_key}")', 'secret-in-log');
  hasNot('auth.js', "console.log('token set', !!accessToken, apiKey.length);", 'secret-in-log');
  hasNot('chat.js', 'for await (const token of stream) console.log(token);', 'secret-in-log'); // a text token
  hasNot('auth.js', "console.log('password reset email sent');", 'secret-in-log'); // only in the words
  hasNot('ai.js', "console.log('key present:', !!process.env.OPENAI_API_KEY);", 'secret-in-log');
  hasNot('src/server.ts', 'console.log(`[x402] settled with ${cfg.kind === "apikey" ? "a Circle API key" : "the keyless trial"}`);', 'secret-in-log'); // words in a string
  // a script someone runs by hand prints the key it just made so they can copy it; a logger there still counts
  hasNot('scripts/register-agent-example.js', "const privateKey = bs58.encode(kp.secretKey);\nconsole.log('Private Key:', privateKey);", 'secret-in-log');
  hasNot('backend/seed_data.py', 'print(f" API Key: {company.api_key}")', 'secret-in-log');
  has('scripts/sync.js', "logger.info('using', apiKey);", 'secret-in-log');
});

test('env-not-ignored', () => {
  const example = { path: '.env.example', text: 'OPENAI_API_KEY=\n' };
  assert.ok(found([example, { path: '.gitignore', text: 'node_modules\n*.local\n' }]).includes('env-not-ignored'));
  assert.ok(found([example]).includes('env-not-ignored')); // no .gitignore at all
  assert.ok(!found([example, { path: '.gitignore', text: 'node_modules\n.env\n' }]).includes('env-not-ignored'));
  assert.ok(!found([example, { path: '.gitignore', text: '.env*\n!.env.example\n' }]).includes('env-not-ignored'));
  assert.ok(!found([{ path: 'web/.env.example', text: 'X=' }, { path: '.gitignore', text: '**/.env\n' }]).includes('env-not-ignored'));
  assert.ok(!found([{ path: 'web/.env.example', text: 'X=' }, { path: 'web/.gitignore', text: '.env\n' }]).includes('env-not-ignored'));
  assert.ok(found([{ path: 'web/.env.example', text: 'X=' }, { path: 'api/.gitignore', text: '.env\n' }]).includes('env-not-ignored'));
});

test('no-security-headers', () => {
  const server = { path: 'server.js', text: "import express from 'express';\nconst app = express();\napp.listen(3000);" };
  assert.ok(found([server]).includes('no-security-headers'));
  assert.ok(!found([{ ...server, text: server.text.replace('const app', "import helmet from 'helmet';\nconst app") }]).includes('no-security-headers'));
  assert.ok(!found([server, { path: 'vercel.json', text: '{"headers":[{"source":"/(.*)","headers":[{"key":"X-Content-Type-Options","value":"nosniff"}]}]}' }]).includes('no-security-headers'));
  assert.ok(found([{ path: 'next.config.mjs', text: 'export default {};' }]).includes('no-security-headers'));
  assert.ok(!found([{ path: 'index.js', text: 'export const x = 1;' }]).includes('no-security-headers')); // no server
});

// on the command line: off by default, on with --preset security
const cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'tellsweep.mjs');
function run(files, ...args) {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-security-'));
  try {
    for (const [path, text] of Object.entries(files)) { mkdirSync(dirname(join(dir, path)), { recursive: true }); writeFileSync(join(dir, path), text); }
    const r = spawnSync(process.execPath, [cli, dir, '--json', '--fail-on', 'none', '--no-config', ...args], { encoding: 'utf8' });
    assert.equal(r.status, 0, r.stderr);
    return new Set(JSON.parse(r.stdout)[0].findings.map((f) => f.id));
  } finally { rmSync(dir, { recursive: true, force: true }); }
}

test('the security rules run only when asked for', () => {
  const app = { 'server.js': "import cors from 'cors';\napp.use(cors());\nconsole.log('pw', password);\n", 'package.json': '{"dependencies":{"cors":"1"}}' };
  const plain = run(app);
  assert.ok(!plain.has('cors-wildcard') && !plain.has('secret-in-log'), [...plain].join(', '));
  const asked = run(app, '--preset', 'security');
  assert.ok(asked.has('cors-wildcard') && asked.has('secret-in-log'), [...asked].join(', '));
  // --list-rules with no preset still lists them
  const list = spawnSync(process.execPath, [cli, '--list-rules', '--no-config'], { encoding: 'utf8' }).stdout;
  assert.match(list, /cors-wildcard/);
});

// from the framework defaults list of cloudflare/security-audit-skill (MIT, commit 0af7d42)
test('signing-key-in-code', () => {
  const dj = (line) => `INSTALLED_APPS = []\n${line}\nDEBUG = False\n`;
  has('mysite/settings.py', dj("SECRET_KEY = 'django-insecure-8f$k2#m!x9q@w7z&v4p'"), 'signing-key-in-code');
  has('mysite/settings.py', dj("SECRET_KEY = os.environ.get('SECRET_KEY', 'django-insecure-8f$k2#m!x9q@w7z')"), 'signing-key-in-code');
  has('app.py', "from flask import Flask\napp = Flask(__name__)\napp.secret_key = 'super-secret-key-123'", 'signing-key-in-code');
  has('app.py', "from flask import Flask\napp = Flask(__name__)\napp.config['SECRET_KEY'] = 'a8f5f167f44f4964e6c998dee827110c'", 'signing-key-in-code');
  has('config/secrets.yml', 'development:\n  secret_key_base: 1111\n\nproduction:\n  secret_key_base: 3b7cd727ee24e8444053437c36cc66c3a8f5f167f44f4964e6c998dee827110c\n', 'signing-key-in-code');
  hasNot('mysite/settings.py', dj("SECRET_KEY = os.environ['DJANGO_SECRET_KEY']"), 'signing-key-in-code');
  hasNot('mysite/settings/dev.py', dj("SECRET_KEY = 'django-insecure-8f$k2#m!x9q@w7z&v4p'"), 'signing-key-in-code');
  hasNot('app.py', "from flask import Flask\napp.secret_key = os.environ['FLASK_SECRET_KEY']", 'signing-key-in-code');
  hasNot('config/secrets.yml', 'development:\n  secret_key_base: 3b7cd727ee24e8444053437c36cc66c3a8f5f167f44f4964\nproduction:\n  secret_key_base: <%= ENV["SECRET_KEY_BASE"] %>\n', 'signing-key-in-code');
  has('config.py', "import flask\nclass Config:\n    SECRET_KEY = 'my-very-secret-flask-key'\n", 'signing-key-in-code');
  hasNot('flask/config.py', 'from flask import Flask\nclass Config:\n    \"\"\"Example::\n\nSECRET_KEY = \'development key\'\n    \"\"\"\n', 'signing-key-in-code'); // a docstring
  hasNot('mysite/settings/base.py', dj("SECRET_KEY = 'django-insecure-8f$k2#m!x9q@w7z&v4p'"), 'signing-key-in-code', [{ path: 'mysite/settings/production.py', text: "from .base import *\nSECRET_KEY = os.environ['SECRET_KEY']\n" }]);
  has('mysite/settings/base.py', dj("SECRET_KEY = 'django-insecure-8f$k2#m!x9q@w7z&v4p'"), 'signing-key-in-code', [{ path: 'mysite/settings/dev.py', text: 'from .base import *\n' }]);
  hasNot('tests/settings.py', dj("SECRET_KEY = 'django-insecure-8f$k2#m!x9q@w7z&v4p'"), 'signing-key-in-code');
});

test('allowed-hosts-wildcard', () => {
  has('mysite/settings.py', "INSTALLED_APPS = []\nALLOWED_HOSTS = ['*']\n", 'allowed-hosts-wildcard');
  has('mysite/settings/production.py', 'from .base import *\nALLOWED_HOSTS = ["localhost", "*"]\n', 'allowed-hosts-wildcard');
  hasNot('mysite/settings.py', "INSTALLED_APPS = []\nALLOWED_HOSTS = ['example.com', '.example.com']\n", 'allowed-hosts-wildcard');
  hasNot('mysite/settings.py', "INSTALLED_APPS = []\nALLOWED_HOSTS = os.environ.get('ALLOWED_HOSTS', '').split(',')\n", 'allowed-hosts-wildcard');
  hasNot('mysite/settings/local.py', "from .base import *\nALLOWED_HOSTS = ['*']\n", 'allowed-hosts-wildcard');
  hasNot('settings/common.py', "INSTALLED_APPS = []\nALLOWED_HOSTS = ['*']\n", 'allowed-hosts-wildcard', [{ path: 'settings/config.py.prod.example', text: '' }]);
});

test('debug-endpoint-exposed', () => {
  has('src/main/resources/application.properties', 'management.endpoints.web.exposure.include=*\n', 'debug-endpoint-exposed');
  has('src/main/resources/application.properties', 'management.endpoints.web.exposure.include=health,heapdump\n', 'debug-endpoint-exposed');
  has('src/main/resources/application.yml', 'management:\n  endpoints:\n    web:\n      exposure:\n        include: "*"\n', 'debug-endpoint-exposed');
  has('src/main/resources/application.properties', 'spring.h2.console.enabled=true\nspring.h2.console.settings.web-allow-others=true\n', 'debug-endpoint-exposed');
  hasNot('src/main/resources/application.properties', 'management.endpoints.web.exposure.include=health,info\n', 'debug-endpoint-exposed');
  hasNot('src/main/resources/application.yml', 'management:\n  endpoints:\n    web:\n      exposure:\n        include: [\'configprops\', \'env\', \'health\', \'loggers\']\n', 'debug-endpoint-exposed'); // JHipster: behind an admin role
  hasNot('src/main/resources/application-dev.properties', 'management.endpoints.web.exposure.include=*\n', 'debug-endpoint-exposed');
  hasNot('src/test/resources/application.properties', 'management.endpoints.web.exposure.include=*\n', 'debug-endpoint-exposed');
});

test('nginx-alias-traversal', () => {
  has('nginx.conf', 'server {\n  location /static {\n    alias /srv/app/static/;\n  }\n}\n', 'nginx-alias-traversal');
  has('conf.d/default.conf', 'location ^~ /media { alias "/data/media/"; }', 'nginx-alias-traversal');
  hasNot('nginx.conf', 'location /static/ {\n  alias /srv/app/static/;\n}\n', 'nginx-alias-traversal');
  hasNot('nginx.conf', 'location /static {\n  alias /srv/app/static;\n}\n', 'nginx-alias-traversal');
  hasNot('nginx.conf', 'location ~ ^/static/(.*)$ {\n  alias /srv/app/static/$1;\n}\n', 'nginx-alias-traversal');
  hasNot('nginx.conf', '# location /static { alias /srv/app/static/; }\n', 'nginx-alias-traversal');
});

test('framework defaults added to existing security rules', () => {
  has('cloudflared/config.yml', 'tunnel: 6ff42ae2\ningress:\n  - hostname: app.example.com\n    service: https://localhost:8443\n    originRequest:\n      noTLSVerify: true\n  - service: http_status:404\n', 'tls-verify-off');
  hasNot('config.yml', 'theme:\n  noTLSVerify: true\n', 'tls-verify-off'); // not a tunnel config
  has('config/environments/production.rb', 'Rails.application.configure do\n  config.consider_all_requests_local = true\nend\n', 'debug-mode-on');
  hasNot('config/environments/production.rb', 'Rails.application.configure do\n  config.consider_all_requests_local = false\nend\n', 'debug-mode-on');
  has('src/main/resources/application.properties', 'server.error.include-stacktrace=always\n', 'stack-trace-response');
  hasNot('src/main/resources/application.properties', 'server.error.include-stacktrace=never\n', 'stack-trace-response');
  has('mysite/settings.py', "TEMPLATES = [{'BACKEND': 'django.template.backends.django.DjangoTemplates', 'OPTIONS': {'autoescape': False}}]\n", 'unsanitized-html');
  hasNot('mysite/settings.py', "TEMPLATES = [{'BACKEND': 'django.template.backends.django.DjangoTemplates', 'OPTIONS': {'context_processors': []}}]\n", 'unsanitized-html');
});

test('client-price-trusted', () => {
  has('api/checkout.js', 'const stripe = require("stripe")(k);\napp.post("/pay", async (req, res) => {\n  const pi = await stripe.paymentIntents.create({ amount: req.body.amount, currency: "usd" });\n});', 'client-price-trusted');
  has('app/api/checkout/route.ts', 'import Stripe from "stripe";\nexport async function POST(req) {\n  const { price, name } = await req.json();\n  const s = await stripe.checkout.sessions.create({ line_items: [{ price_data: { currency: "usd", unit_amount: price * 100, product_data: { name } }, quantity: 1 }] });\n}', 'client-price-trusted');
  has('app.py', 'import stripe\ndata = request.get_json()\nintent = stripe.PaymentIntent.create(amount=data["amount"], currency="usd")', 'client-price-trusted');
  hasNot('api/checkout.js', 'const stripe = require("stripe")(k);\nconst { productId } = req.body;\nconst product = await db.product.find(productId);\nawait stripe.paymentIntents.create({ amount: product.price, currency: "usd" });', 'client-price-trusted');
  hasNot('api/checkout.js', 'const stripe = require("stripe")(k);\nconst { priceId } = req.body;\nawait stripe.checkout.sessions.create({ line_items: [{ price: PRICES[priceId], quantity: 1 }] });', 'client-price-trusted');
  hasNot('api/checkout.js', 'const stripe = require("stripe")(k);\nawait stripe.paymentIntents.create({ amount: total, currency: "usd" });', 'client-price-trusted'); // computed elsewhere
  // the client picks a plan by id, and annual or monthly with a flag; both prices are the server's
  hasNot('app/api/checkout/route.ts', 'import Stripe from "stripe";\nexport async function POST(request) {\n  const body = await request.json();\n  const { productType, annual = false } = body;\n  const creditPack = CREDIT_PACKS.find((p) => p.id === productType);\n  const subPlan = SUBSCRIPTION_PLANS.find((p) => p.id === productType);\n  if (creditPack) {\n    await stripe.checkout.sessions.create({ line_items: [{ price_data: { currency: "usd", unit_amount: creditPack.usdc * 100 }, quantity: 1 }] });\n  }\n  const monthlyPrice = subPlan.usdc * 100;\n  const annualPrice = Math.round(subPlan.usdc * 12 * 0.85) * 100;\n  const unitAmount = annual ? annualPrice : monthlyPrice;\n  await stripe.checkout.sessions.create({ line_items: [{ price_data: { currency: "usd", unit_amount: unitAmount }, quantity: 1 }] });\n}', 'client-price-trusted');
  has('app/api/checkout/route.ts', 'import Stripe from "stripe";\nexport async function POST(req) {\n  const { price, annual } = await req.json();\n  const amt = annual ? price * 12 : price;\n  await stripe.checkout.sessions.create({ line_items: [{ price_data: { unit_amount: amt } }] });\n}', 'client-price-trusted');
  has('api/checkout.js', 'const stripe = require("stripe")(k);\nconst body = await req.json();\nconst item = body.items.find((i) => i.id === x);\nawait stripe.paymentIntents.create({ amount: item.price });', 'client-price-trusted'); // a lookup in what the client sent
});

test('role-from-request', () => {
  has('routes/auth.js', 'router.post("/signup", async (req, res) => {\n  const { email, password, role } = req.body;\n  const user = await User.create({ email, password: hash, role });\n});', 'role-from-request');
  has('routes/auth.js', 'router.post("/register", async (req, res) => {\n  const user = await User.create(req.body);\n});', 'role-from-request');
  has('routes/users.js', 'app.post("/signup", async (req, res) => { await prisma.user.create({ data: { email: req.body.email, role: req.body.role } }); });', 'role-from-request');
  has('src/lib/auth.ts', 'if (user.user_metadata?.role === "admin") return true;', 'role-from-request');
  has('supabase/migrations/001.sql', "create policy admin on posts using ((auth.jwt() -> 'user_metadata' ->> 'role') = 'admin' or raw_user_meta_data->>'role' = 'admin');", 'role-from-request');
  hasNot('routes/auth.js', 'router.post("/signup", async (req, res) => {\n  const { email, password } = req.body;\n  const user = await User.create({ email, password: hash, role: "user" });\n});', 'role-from-request');
  hasNot('routes/auth.js', 'router.post("/signup", async (req, res) => {\n  const { email, role } = req.body;\n  if (!["buyer", "seller"].includes(role)) return res.status(400).end();\n  await User.create({ email, role });\n});', 'role-from-request');
  hasNot('routes/admin/users.js', 'router.post("/", requireAdmin, async (req, res) => { await User.create({ email: req.body.email, role: req.body.role }); });', 'role-from-request');
  hasNot('src/lib/auth.ts', 'if (user.app_metadata?.role === "admin") return true;', 'role-from-request');
});

test('login-no-rate-limit', () => {
  has('server.js', 'app.post("/api/auth/login", async (req, res) => { const u = await User.findOne({ email: req.body.email }); });', 'login-no-rate-limit');
  has('app/api/verify-otp/route.ts', 'export async function POST(req) { const { code } = await req.json(); }', 'login-no-rate-limit');
  has('main.py', '@app.post("/auth/login")\nasync def login(form: LoginForm):\n    pass', 'login-no-rate-limit');
  hasNot('server.js', 'const rateLimit = require("express-rate-limit");\napp.post("/api/auth/login", limiter, async (req, res) => {});', 'login-no-rate-limit');
  hasNot('server.js', 'app.post("/api/auth/login", async (req, res) => {});', 'login-no-rate-limit', [{ path: 'package.json', text: '{"dependencies":{"@upstash/ratelimit":"1.0.0"}}' }]);
  hasNot('app/api/login/route.ts', 'export async function POST(req) { const { email, password } = await req.json(); await supabase.auth.signInWithPassword({ email, password }); }', 'login-no-rate-limit');
  hasNot('server.js', 'app.get("/login", (req, res) => res.render("login"));', 'login-no-rate-limit');
  // Go: gin, fiber and net/http routes, and Go's limiters (from tutorial apps such as go-clean-template and simplebank)
  has('api/route/login_route.go', 'func NewLoginRouter(group *gin.RouterGroup) {\n\tgroup.POST("/login", lc.Login)\n}', 'login-no-rate-limit');
  has('internal/controller/restapi/v1/router.go', 'authGroup.Post("/login", r.login)', 'login-no-rate-limit');
  has('cmd/server/main.go', 'mux.HandleFunc("POST /auth/login", h.Login)', 'login-no-rate-limit');
  hasNot('cmd/server/main.go', 'mux.HandleFunc("POST /auth/login", h.Login)', 'login-no-rate-limit', [{ path: 'go.mod', text: 'module x\nrequire golang.org/x/time v0.5.0\n' }, { path: 'internal/mw/limit.go', text: 'import "golang.org/x/time/rate"\nvar l = rate.NewLimiter(5, 10)' }]);
  hasNot('api/route/login_route.go', 'group.POST("/login", lc.Login)', 'login-no-rate-limit', [{ path: 'go.mod', text: 'require github.com/didip/tollbooth/v7 v7.0.1' }]);
  hasNot('api/route/login_test.go', 'group.POST("/login", lc.Login)', 'login-no-rate-limit'); // a test
  hasNot('api/route/token.go', 'group.POST("/token", lc.Refresh)', 'login-no-rate-limit');
});

test('admin-route-no-auth', () => {
  has('server.js', 'app.get("/api/admin/users", async (req, res) => { res.json(await User.find()); });', 'admin-route-no-auth');
  has('app/api/admin/stats/route.ts', 'export async function GET() { return Response.json(await db.order.count()); }', 'admin-route-no-auth');
  has('main.py', '@app.delete("/admin/users/{id}")\ndef delete_user(id: int):\n    db.delete(id)', 'admin-route-no-auth');
  hasNot('CTFd/admin/teams.py', 'from CTFd.utils.decorators import admins_only\n\n@admin.route("/admin/teams")\n@admins_only\ndef teams_listing():\n    pass\n', 'admin-route-no-auth'); // CTFd 3.4
  hasNot('server.js', 'app.get("/api/admin/users", requireAdmin, async (req, res) => { res.json(await User.find()); });', 'admin-route-no-auth');
  hasNot('app/api/admin/stats/route.ts', 'export async function GET() { const session = await getServerSession(); if (!session) return new Response(null, { status: 401 }); }', 'admin-route-no-auth');
  hasNot('app/api/admin/stats/route.ts', 'export async function GET() { return Response.json(1); }', 'admin-route-no-auth', [{ path: 'middleware.ts', text: 'export const config = { matcher: ["/admin/:path*", "/api/admin/:path*"] };' }]);
});

test('static-serves-root', () => {
  has('server.js', 'app.use(express.static(__dirname));', 'static-serves-root');
  has('server.js', "app.use(express.static('.'));", 'static-serves-root');
  has('main.py', 'app.mount("/", StaticFiles(directory="."), name="static")', 'static-serves-root');
  has('Dockerfile', 'FROM nginx:alpine\nCOPY . /usr/share/nginx/html\n', 'static-serves-root');
  hasNot('server.js', "app.use(express.static(path.join(__dirname, 'public')));", 'static-serves-root');
  hasNot('Dockerfile', 'FROM nginx:alpine\nCOPY --from=build /app/dist /usr/share/nginx/html\n', 'static-serves-root');
  hasNot('Dockerfile', 'FROM nginx:alpine\nCOPY . /usr/share/nginx/html\n', 'static-serves-root', [{ path: '.dockerignore', text: '.git\n.env\nnode_modules\n' }]);
});

test('upload-unsafe-name', () => {
  has('app.py', 'f = request.files["file"]\nf.save(os.path.join(app.config["UPLOAD_FOLDER"], f.filename))', 'upload-unsafe-name');
  has('app/api/upload/route.ts', 'const form = await req.formData();\nconst file = form.get("file");\nawait writeFile(path.join(process.cwd(), "public/uploads", file.name), buf);', 'upload-unsafe-name');
  has('server.js', 'const fileUpload = require("express-fileupload");\nconst file = req.files.upload;\nfile.mv(path.join(__dirname, "uploads", file.name));', 'upload-unsafe-name');
  hasNot('app.py', 'from werkzeug.utils import secure_filename\nf = request.files["file"]\nf.save(os.path.join(UPLOADS, secure_filename(f.filename)))', 'upload-unsafe-name');
  hasNot('app/api/upload/route.ts', 'const form = await req.formData();\nconst file = form.get("file");\nawait writeFile(path.join(dir, `${randomUUID()}.png`), buf);', 'upload-unsafe-name');
  hasNot('server.js', 'const upload = multer({ dest: "uploads/" });\nfs.rename(req.file.path, path.join("uploads", req.file.filename), cb);', 'upload-unsafe-name');
});

test('prompt-injection-system', () => {
  has('api/chat.js', 'import OpenAI from "openai";\nconst { persona, message } = req.body;\nawait openai.chat.completions.create({ messages: [{ role: "system", content: `You are ${persona}. Be helpful.` }, { role: "user", content: message }] });', 'prompt-injection-system');
  has('app/api/chat/route.ts', 'import Anthropic from "@anthropic-ai/sdk";\nconst body = await req.json();\nawait anthropic.messages.create({ system: `You are a tutor for ${body.subject}.`, messages });', 'prompt-injection-system');
  hasNot('proxy/anthropic.ts', 'import Anthropic from "@anthropic-ai/sdk";\nconst body = await req.json();\nawait anthropic.messages.create({ system: body.system, messages: body.messages });', 'prompt-injection-system'); // a proxy passing it on
  has('app.py', 'from openai import OpenAI\ndata = request.get_json()\nclient.chat.completions.create(messages=[{"role": "system", "content": f"Answer as {data[\'role\']}"}])', 'prompt-injection-system');
  hasNot('api/chat.js', 'import OpenAI from "openai";\nconst { message } = req.body;\nawait openai.chat.completions.create({ messages: [{ role: "system", content: "You are a support bot." }, { role: "user", content: message }] });', 'prompt-injection-system');
  hasNot('api/chat.js', 'import OpenAI from "openai";\nconst { message } = req.body;\nawait openai.chat.completions.create({ messages: [{ role: "system", content: `Today is ${new Date().toISOString()}` }, { role: "user", content: message }] });', 'prompt-injection-system');
});

test('unsanitized-html: reflected and DOM XSS (0.18.0)', () => {
  has('server.js', 'app.get("/search", (req, res) => { res.send(`<h1>Results for ${req.query.q}</h1>`); });', 'unsanitized-html');
  has('public/app.js', 'const q = new URLSearchParams(location.search).get("q");\nel.innerHTML = location.hash.slice(1);', 'unsanitized-html');
  has('app.py', '@app.route("/hi")\ndef hi():\n    return f"<p>Hello {request.args.get(\'name\')}</p>"', 'unsanitized-html');
  hasNot('server.js', 'app.get("/search", (req, res) => { res.send(`<h1>Results for ${escapeHtml(req.query.q)}</h1>`); });', 'unsanitized-html');
  hasNot('server.js', 'app.get("/", (req, res) => { res.send(`<h1>${title}</h1>`); });', 'unsanitized-html');
  hasNot('app.py', 'def hi():\n    return f"<p>Hello {name}</p>"', 'unsanitized-html');
});

test('webhook-unverified: more payment providers (0.18.0)', () => {
  has('app/api/webhooks/lemon/route.ts', 'export async function POST(req) { const body = await req.json(); if (body.meta.event_name === "order_created") await grant(body); }', 'webhook-unverified');
  has('api/razorpay.js', 'app.post("/hook", (req, res) => { if (req.body.event === "payment.captured") markPaid(req.body); });', 'webhook-unverified');
  hasNot('api/razorpay.js', 'app.post("/hook", (req, res) => { const sig = req.headers["x-razorpay-signature"]; if (!valid(sig)) return; if (req.body.event === "payment.captured") markPaid(req.body); });', 'webhook-unverified');
});

test('supabase-open-read-policy', () => {
  const id = 'supabase-open-read-policy', sql = 'supabase/migrations/001.sql';
  const profiles = 'create table public.profiles (id uuid primary key, full_name text, phone text);\n';
  const open = 'create policy "Profiles viewable by everyone" on public.profiles for select using (true);';
  has(sql, profiles + open, id);
  has(sql, `${profiles}create policy "all" on profiles to anon using ((true));`, id); // no FOR means every command
  has(sql, 'create table articles (id int, title text, password text);\ncreate policy "read" on articles for select using (true);', id); // a secret on any table
  hasNot(sql, 'create table posts (id int, title text);\ncreate policy "read" on posts for select using (true);', id); // public content
  hasNot(sql, 'create table restaurants (id int, phone text, address text);\ncreate policy "read" on restaurants for select using (true);', id); // there to be called
  hasNot(sql, `${profiles}create policy "own" on profiles for select using (auth.uid() = id);`, id);
  hasNot(sql, `${profiles}create policy "team" on profiles for select to authenticated using (true);`, id);
  hasNot(sql, profiles + open, id, [{ path: 'supabase/migrations/002.sql', text: 'drop policy "Profiles viewable by everyone" on public.profiles;' }]);
  hasNot(sql, profiles + open, id, [{ path: 'supabase/migrations/002.sql', text: 'revoke select on public.profiles from anon;' }]);
});

test('ai-route-no-auth', () => {
  const id = 'ai-route-no-auth', next = 'app/api/chat/route.ts';
  const body = 'const { messages } = await req.json();\n  return streamText({ model, messages }).toResponse();\n}';
  const edge = "const corsHeaders = {\n  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey',\n};\nserve(async (req) => {\n  const { messages } = await req.json();\n  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', { headers: { Authorization: `Bearer ${KEY}` }, body: JSON.stringify({ messages }) });\n  if (r.status === 429) throw new Error('Rate limit exceeded');\n});";
  has(next, `export async function POST(req) {\n  ${body}`, id);
  has('supabase/functions/mentor/index.ts', edge, id); // its own CORS list, outgoing key and the provider's limit are not checks
  has('server.js', "app.post('/api/describe', async (req, res) => {\n  const r = await openai.chat.completions.create({ messages: req.body.messages });\n  res.json(r);\n});", id);
  has('main.py', '@app.post("/chat")\ndef chat(body: Body):\n    return client.chat.completions.create(messages=body.messages)\n', id);
  hasNot(next, `export async function POST(req) {\n  const session = await auth();\n  if (!session) return new Response(null, { status: 401 });\n  ${body}`, id);
  hasNot(next, `export async function POST(req) {\n  const { apiKey } = await req.json();\n  const { text } = await generateText({ model: openai(apiKey) });\n}`, id); // the visitor's own key
  hasNot('src/lib/ai.ts', 'export const ask = (messages) => openai.chat.completions.create({ messages });', id); // not a route
  hasNot('server.js', "app.use('/api', requireAuth);\napp.post('/api/describe', async (req, res) => {\n  await openai.chat.completions.create({});\n});", id);
  const open = `export async function POST(req) {\n  ${body}`;
  hasNot(next, open, id, [{ path: 'middleware.ts', text: "import { clerkMiddleware } from '@clerk/nextjs/server';\nexport default clerkMiddleware();" }]);
  hasNot(next, open, id, [{ path: 'package.json', text: '{ "dependencies": { "@upstash/ratelimit": "^2" } }' }]);
  hasNot(next, open, id, [{ path: 'lib/usage.ts', text: 'export async function spendCredits(userId) {}' }]);
  // a middleware file does not run in front of an Edge Function
  has('supabase/functions/mentor/index.ts', edge, id, [{ path: 'middleware.ts', text: 'export function middleware(req) { return updateSession(req); }' }]);
});

test('supabase-service-role-client', () => {
  const read = 'const admin = createClient(url, process.env.SUPABASE_SERVICE_ROLE_KEY!);';
  const vite = [{ path: 'package.json', text: '{ "devDependencies": { "vite": "^6.0.0" } }' }];
  has('components/Users.tsx', `'use client';\n${read}`, 'supabase-service-role-client');
  has('components/Users.tsx', `// the user list\n"use client"\nconst { SUPABASE_SERVICE_ROLE_KEY } = process.env;`, 'supabase-service-role-client');
  has('src/pages/Admin.vue', `<script setup>\n${read}\n</script>`, 'supabase-service-role-client');
  has('src/components/Users.jsx', 'createClient(url, import.meta.env["SUPABASE_SECRET_KEY"]);', 'supabase-service-role-client', vite);
  // the same read where it belongs: a server component, a route, a server-only module, an app that renders on a server
  hasNot('src/components/Users.tsx', read, 'supabase-service-role-client');
  hasNot('app/api/users/route.ts', read, 'supabase-service-role-client');
  hasNot('server/db.ts', read, 'supabase-service-role-client', vite);
  hasNot('src/components/Users.tsx', read, 'supabase-service-role-client', [{ path: 'package.json', text: '{ "dependencies": { "next": "15", "vite": "6" } }' }]);
  hasNot('apps/web/src/components/Users.tsx', read, 'supabase-service-role-client', [...vite, { path: 'apps/web/package.json', text: '{ "dependencies": { "next": "15" } }' }]); // the nearest one decides
  // words about the key, not a read of it; the anon key; a Node script kept under public/
  hasNot('components/Setup.tsx', "'use client';\nexport const Help = () => <p>Set SUPABASE_SERVICE_ROLE_KEY on the server</p>;", 'supabase-service-role-client');
  hasNot('components/Users.tsx', "'use client';\ncreateClient(url, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY);", 'supabase-service-role-client');
  hasNot('public/export.js', `const fs = require('fs');\n${read}`, 'supabase-service-role-client');
  // a public prefix is public-env-secret's finding, reported once
  hasNot('components/Users.tsx', "'use client';\ncreateClient(url, process.env.NEXT_PUBLIC_SUPABASE_SERVICE_ROLE_KEY);", 'supabase-service-role-client');
});

test('stripe-webhook-parsed-body', () => {
  const next = (read, arg = 'body') => `export async function POST(req) {\n  const body = await req.${read}();\n  const event = stripe.webhooks.constructEvent(${arg}, sig, secret);\n}`;
  has('app/api/stripe/route.ts', next('json'), 'stripe-webhook-parsed-body');
  has('app/api/stripe/route.ts', next('json', 'JSON.stringify(body)'), 'stripe-webhook-parsed-body');
  has('app/api/stripe/route.ts', next('json').replace('constructEvent', 'constructEventAsync').replace('stripe.webhooks', 'await stripe.webhooks'), 'stripe-webhook-parsed-body');
  hasNot('app/api/stripe/route.ts', next('text'), 'stripe-webhook-parsed-body');
  hasNot('app/api/stripe/route.ts', next('text') + '\nexport async function PUT(req) { const body = await req.json(); return save(body); }', 'stripe-webhook-parsed-body'); // JSON in another handler
  const hook = "app.post('/webhook', express.raw({ type: 'application/json' }), (req, res) => { const event = stripe.webhooks.constructEvent(req.body, sig, secret); });";
  has('server.js', `app.use(express.json());\n${hook}`, 'stripe-webhook-parsed-body'); // raw() finds a body that is already read
  hasNot('server.js', `${hook}\napp.use(express.json());`, 'stripe-webhook-parsed-body');
  hasNot('server.js', `app.use('/webhook', express.raw({ type: 'application/json' }));\napp.use(express.json());\napp.post('/webhook', (req, res) => { stripe.webhooks.constructEvent(req.body, sig, secret); });`, 'stripe-webhook-parsed-body');
  hasNot('server.js', "app.use(express.json({ verify: (req, res, buf) => { req.rawBody = buf; } }));\napp.post('/webhook', (req, res) => { stripe.webhooks.constructEvent(req.rawBody, sig, secret); });", 'stripe-webhook-parsed-body');
  const pages = 'export default async function handler(req, res) { const buf = await buffer(req); stripe.webhooks.constructEvent(buf, sig, secret); }';
  has('pages/api/webhook.ts', pages, 'stripe-webhook-parsed-body');
  hasNot('pages/api/webhook.ts', `export const config = { api: { bodyParser: false } };\n${pages}`, 'stripe-webhook-parsed-body');
  hasNot('src/lessons.ts', "export const bad = 'stripe.webhooks.constructEvent(await req.json(), sig, secret)';", 'stripe-webhook-parsed-body'); // code in a string
});

test('vercel-cron-unauthenticated', () => {
  const crons = (...paths) => ({ path: 'vercel.json', text: JSON.stringify({ crons: paths.map((path) => ({ path, schedule: '0 8 * * *' })) }) });
  const open = 'export async function GET() {\n  await sendReminders();\n  return Response.json({ ok: true });\n}', id = 'vercel-cron-unauthenticated';
  has('app/api/cron/remind/route.ts', open, id, [crons('/api/cron/remind')]);
  has('src/app/(jobs)/api/cron/remind/route.ts', open, id, [crons('/api/cron/remind/?batch=1')]); // a route group, a query
  has('pages/api/remind.js', 'export default async function handler(req, res) { await sendReminders(); res.end(); }', id, [crons('/api/remind')]);
  has('apps/web/app/api/cron/remind/route.ts', open, id, [{ ...crons('/api/cron/remind'), path: 'apps/web/vercel.json' }]);
  // a call out with a bearer token is not a check on the caller, and neither is a check that was commented out
  has('app/api/cron/remind/route.ts', open.replace('await sendReminders();', "await fetch(MAIL, { headers: { Authorization: `Bearer ${process.env.MAIL_TOKEN}` } });"), id, [crons('/api/cron/remind')]);
  has('app/api/cron/remind/route.ts', open.replace('await', "// if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return deny();\n  await"), id, [crons('/api/cron/remind')]);
  hasNot('app/api/cron/remind/route.ts', open.replace('GET() {', "GET(req) {\n  if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return new Response('no', { status: 401 });"), id, [crons('/api/cron/remind')]);
  hasNot('app/api/cron/remind/route.ts', open.replace('GET() {', 'GET(req) {\n  const denied = verifyCron(req); if (denied) return denied;'), id, [crons('/api/cron/remind')]);
  hasNot('app/api/cron/remind/route.ts', "import { handler } from './job';\nexport const GET = guarded(handler);", id, [crons('/api/cron/remind')]); // wrapped elsewhere
  hasNot('app/api/posts/route.ts', open, id, [crons('/api/cron/remind')]); // not a cron job
  hasNot('app/api/cron/remind/route.ts', open, id); // no vercel.json
  hasNot('app/api/cron/keep-alive/route.ts', open, id, [crons('/api/cron/keep-alive')]);
  // a middleware that checks the secret covers it; one that checks a visitor's session can't be what lets the job in
  hasNot('app/api/cron/remind/route.ts', open, id, [crons('/api/cron/remind'), { path: 'middleware.ts', text: "if (req.headers.get('authorization') !== `Bearer ${process.env.CRON_SECRET}`) return deny();" }]);
  has('app/api/cron/remind/route.ts', open, id, [crons('/api/cron/remind'), { path: 'middleware.ts', text: 'export default clerkMiddleware();' }]);
  hasNot('app/api/cron/remind/route.ts', open, id, [{ path: 'vercel.json', text: '{ "crons": [{ "path": 5 }, null], }' }]); // not JSON
});

test('admin-route-no-auth: a handler that changes data is P1, one that reads is P2', () => {
  const level = (path, text, more = []) => lintFiles([{ path, text }, ...more], { rules: fileRules }).find((f) => f.id === 'admin-route-no-auth')?.severity;
  assert.equal(level('server.js', 'app.delete("/api/admin/users/:id", async (req, res) => { await User.remove(req.params.id); });'), 'P1');
  assert.equal(level('server.js', 'app.get("/api/admin/users", async (req, res) => { res.json(await User.find()); });'), 'P2');
  assert.equal(level('app/api/admin/users/route.ts', 'export async function PATCH(req) { await db.update(await req.json()); }'), 'P1');
  assert.equal(level('app/api/admin/users/route.ts', 'export async function GET() { return Response.json(await db.all()); }'), 'P2');
  assert.equal(level('pages/api/admin/users.ts', "export default async function handler(req, res) { if (req.method === 'POST') await db.add(req.body); }"), 'P1');
  // a guard mounted in another file may cover it, and so may the route it hands the request to
  assert.equal(level('routes/admin.js', 'router.post("/admin/users", (req, res) => { User.add(req.body); });', [{ path: 'app.js', text: "app.use('/admin', requireLogin, adminRoutes);" }]), 'P2');
  assert.equal(level('app/api/admin/players/route.ts', 'import { PATCH as update } from "../tournament/route";\nexport async function PATCH(req) { return update(req); }'), 'P2');
});
