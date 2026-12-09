// The app security rules (category 'security', --preset security): for each, what it catches and a near miss it
// leaves alone. docs/security.md maps them to the checklist they come from.
// tellsweep-ok-file sql-string-built unsanitized-html cors-wildcard insecure-cookie weak-password-hash jwt-no-expiry upload-no-limit open-database-rules supabase-no-rls public-bucket webhook-unverified stack-trace-response debug-mode-on tls-verify-off secret-in-log env-not-ignored no-security-headers: the tests feed these examples to the rules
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
});

test('weak-password-hash', () => {
  has('auth.js', "const h = crypto.createHash('sha256').update(password).digest('hex');", 'weak-password-hash');
  has('auth.js', 'const h = CryptoJS.SHA256(req.body.password).toString();', 'weak-password-hash');
  has('auth.py', 'h = hashlib.md5(password.encode()).hexdigest()', 'weak-password-hash');
  has('auth.js', 'const stored = btoa(password);', 'weak-password-hash');
  hasNot('auth.js', 'const h = await bcrypt.hash(password, 12);', 'weak-password-hash');
  hasNot('auth.py', "dk = hashlib.pbkdf2_hmac('sha256', password.encode(), salt, 600000)", 'weak-password-hash');
  hasNot('etag.js', "const etag = crypto.createHash('sha1').update(body).digest('hex');", 'weak-password-hash');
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
});

test('supabase-no-rls', () => {
  has('supabase/migrations/001_init.sql', 'create table public.profiles (id uuid primary key);', 'supabase-no-rls');
  has('supabase/migrations/002.sql', 'alter table todos disable row level security;', 'supabase-no-rls');
  const enable = { path: 'supabase/migrations/002_rls.sql', text: 'alter table public.profiles enable row level security;' };
  hasNot('supabase/migrations/001_init.sql', 'create table public.profiles (id uuid primary key);', 'supabase-no-rls', [enable]);
  hasNot('supabase/migrations/001_init.sql', 'create table private.audit (id int);', 'supabase-no-rls'); // not served
  hasNot('db/schema.sql', 'create table profiles (id int);', 'supabase-no-rls'); // not a Supabase project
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
