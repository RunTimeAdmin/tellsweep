// tellsweep audit --readiness: the presence checks, fed a made-up project (names and a reader) instead of a folder.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readinessSheet, READINESS, unindexedSql, unindexedPrisma } from '../src/readiness.mjs';

const project = (files) => ({ paths: Object.keys(files), read: (p) => files[p] ?? '' });
const sheet = (files, scanned = []) => readinessSheet([{ prefix: '.', files: scanned, project: project(files) }]).join('\n');
const status = (text, n) => new RegExp(`${n}\\. [^\\n]*\\[([^\\]]+)\\]`).exec(text)[1];

const APP = {
  'package.json': '{ "dependencies": { "express": "^4", "pg": "^8" }, "scripts": { "test": "echo \\"Error: no test specified\\" && exit 1" } }',
  'src/server.js': "app.post('/api/signup', async (req, res) => { await db.query('insert into users ...'); });",
  'public/index.html': '<!doctype html><title>x</title>',
};

test('readiness: an app with none of it', () => {
  const t = sheet(APP);
  for (const n of ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8']) assert.equal(status(t, n), 'missing', n);
  assert.match(t, /R1\.[^\n]*\n\s+note: package\.json still has npm's placeholder test script/);
  assert.match(t, /R4\.[\s\S]*?no lockfile for package\.json/);
  assert.match(t, /R7\.[\s\S]*?sign-up in src\/server\.js, and nothing here deletes a user/);
  assert.match(t, /R8\.[\s\S]*?no migrations folder/);
  assert.equal(status(t, 'R11'), 'by hand');
  assert.match(t, /^\s+\d+ found, 8 missing, \d+ by hand, \d+ not applicable$/m);
  assert.match(t, /"found" means the files show it, not that it works/);
});

test('readiness: the same app with each piece in place', () => {
  const t = sheet({
    ...APP,
    'package.json': '{ "dependencies": { "express": "^4", "pg": "^8", "@sentry/node": "^8" }, "devDependencies": { "@playwright/test": "^1" } }',
    'package-lock.json': '{}',
    'src/server.js': APP['src/server.js'] + "\napp.get('/healthz', (req, res) => res.send('ok'));\napp.delete('/api/account', async (req, res) => { await deleteUser(req.user.id); });",
    'src/server.test.js': "test('signup', () => {});",
    'playwright.config.ts': 'export default {};',
    '.github/workflows/ci.yml': 'jobs:\n  test:\n    steps:\n      - run: npm ci\n      - run: npm test\n      - run: npm audit --audit-level=high',
    '.github/dependabot.yml': 'version: 2',
    'migrations/001_init.sql': 'create table users (id serial primary key);\ncreate table orders (id serial primary key, user_id int references users(id));\ncreate index orders_user_id_idx on orders (user_id);',
    '.env.staging.example': 'DATABASE_URL=',
    'k6/checkout.js': 'export default function () {}',
  });
  for (const n of ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9', 'R10', 'R12']) assert.equal(status(t, n), 'found', n);
  assert.match(t, /R1\.[^\n]*\n\s+seen: 1 test file: src\/server\.test\.js/);
  assert.match(t, /R3\.[^\n]*\n\s+seen: tests run in \.github\/workflows\/ci\.yml/);
  assert.match(t, /R4\.[^\n]*\n\s+seen: \.github\/dependabot\.yml, \.github\/workflows\/ci\.yml \(audit step\)/);
  assert.match(t, /R5\.[^\n]*\n\s+seen: @sentry\/node in package\.json/);
  assert.match(t, /R7\.[^\n]*\n\s+seen: src\/server\.js/);
  assert.match(t, /R8\.[\s\S]*?forward-only/);
  assert.equal(status(t, 'R11'), 'by hand'); // never "found": backups live in the provider's settings
});

test('readiness: what is not applicable', () => {
  const lib = sheet({ 'package.json': '{ "name": "lib" }', 'index.js': 'export const add = (a, b) => a + b;', 'index.test.js': '' });
  for (const n of ['R2', 'R5', 'R6', 'R7', 'R8', 'R9', 'R11', 'R12']) assert.equal(status(lib, n), 'n/a', n);
  // a static site: no server to health-check, no database
  const site = sheet({ 'index.html': '<!doctype html>', 'style.css': '' });
  assert.equal(status(site, 'R6'), 'n/a');
  assert.match(site, /a static site: monitor the home page itself/);
  // MongoDB has no schema to migrate
  assert.equal(status(sheet({ 'package.json': '{ "dependencies": { "mongoose": "^8", "express": "^4" } }', 'server.js': "app.get('/', h);" }), 'R8'), 'n/a');
});

test('readiness: near misses', () => {
  // test-looking names that are not tests: agent specs, an __init__.py, a script
  assert.equal(status(sheet({ '.claude/specs/design.md': '', 'tests/__init__.py': '', 'scripts/smoke-test.js': '' }), 'R1'), 'missing');
  // register() for a service worker or a plugin is not a sign-up
  assert.equal(status(sheet({ 'src/sw.ts': "navigator.serviceWorker.register('/sw.js');", 'src/server.js': "app.get('/', h);" }), 'R7'), 'n/a');
  // a tracker named in a string or a comment is not one installed
  assert.equal(status(sheet({ 'src/server.js': "app.get('/', h); // TODO: add sentry, logrocket" }), 'R5'), 'missing');
  // a health check in a Dockerfile counts; /health in a script does not
  assert.equal(status(sheet({ 'src/server.js': "app.get('/', h);", 'Dockerfile': 'FROM node:22\nHEALTHCHECK CMD curl -f http://localhost/ || exit 1' }), 'R6'), 'found');
  assert.equal(status(sheet({ 'src/server.js': "app.get('/', h);", 'scripts/ping.js': "app.get('/health', h);" }), 'R6'), 'missing');
  // a workflow that only deploys
  assert.match(sheet({ '.github/workflows/deploy.yml': 'jobs:\n  d:\n    steps:\n      - run: npx vercel --prod' }), /R3\.[^\n]*\[found\]\n[^\n]*\n\s+note: none of these files runs a test command/);
});

test('unindexedSql: inline and table-level keys, indexes in a later file, primary and unique keys', () => {
  const files = [
    { path: 'm/1.sql', text: 'create table public.orders (\n  id uuid primary key,\n  user_id uuid not null references auth.users(id) on delete cascade,\n  product_id uuid references products (id),\n  coupon_id uuid,\n  constraint orders_coupon_fk foreign key (coupon_id) references coupons(id)\n);\ncreate table likes (user_id uuid references users(id), post_id uuid references posts(id), primary key (user_id, post_id));' },
    { path: 'm/2.sql', text: '-- user_id is looked up on every page\ncreate index if not exists orders_user_idx on public.orders using btree (user_id);\nalter table public.orders add column shop_id uuid references shops(id);\nalter table only invites add constraint fk foreign key (team_id) references teams(id);' },
  ];
  assert.deepEqual(unindexedSql(files).sort(), ['invites.team_id', 'likes.post_id', 'orders.coupon_id', 'orders.product_id', 'orders.shop_id']);
  assert.deepEqual(unindexedSql([{ path: 'x.sql', text: '/* create table t (a int references u(id)); */' }]), []);
});

test('unindexedPrisma: relation fields need an index that leads with them', () => {
  const schema = 'datasource db { provider = "postgresql" }\nmodel Post {\n  id Int @id\n  authorId Int\n  author User @relation(fields: [authorId], references: [id])\n  tagId Int\n  tag Tag @relation(fields: [tagId], references: [id])\n  @@index([tagId, id])\n}\nmodel Profile {\n  id Int @id\n  userId Int @unique\n  user User @relation(fields: [userId], references: [id])\n}\n';
  assert.deepEqual(unindexedPrisma([{ path: 'prisma/schema.prisma', text: schema }]), ['Post.authorId']);
  assert.deepEqual(unindexedPrisma([{ path: 'prisma/schema.prisma', text: schema.replace('postgresql', 'mongodb') }]), []);
});

test('readiness: every item has a question and a status for an empty project', () => {
  for (const item of READINESS) {
    assert.ok(item.ask.length > 40, item.n);
    assert.ok(['found', 'missing', 'n/a', 'by hand'].includes(item.check({ paths: [], app: [], code: [], manifests: [], ci: [], routes: [], pages: [], deps: '', read: () => '', server: false, site: false }).status), item.n);
  }
});
