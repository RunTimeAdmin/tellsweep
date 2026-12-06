// Builds the small sample project the README demo runs on: a few files with the debris and tells
// tellsweep looks for. Usage: node docs/demo/make-fixture.mjs <empty folder>
// tellsweep-ok-file chatgpt-citation: the sample project holds the markers on purpose
import { mkdirSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';

const dir = process.argv[2];
if (!dir) {
  console.error('usage: node docs/demo/make-fixture.mjs <empty folder>');
  process.exit(2);
}
if (existsSync(dir) && readdirSync(dir).length) {
  console.error(`${dir} is not empty`);
  process.exit(2);
}

const files = {
  'README.md': [
    "Certainly! Here's the updated README for your project:",
    '',
    '# invoice-bot',
    '',
    "In today's fast-paced world, invoicing is a testament to how much busywork we tolerate. Let's dive in.",
    '',
    "It's worth noting that this tool sends invoices on a schedule.",
    '',
    'I hope this helps! Let me know if you need any changes.',
    '',
  ],
  'docs.md': [
    "Stripe's API is the standard here 【4†source】 and retries help " +
      '([stripe.com](https://stripe.com/docs?utm_source=chatgpt.com)).',
    '',
  ],
  'src/server.js': [
    'import express from "express";',
    'import { retryFetch } from "fetch-retry-plus";',
    '',
    '// ── Helpers ' + '─'.repeat(30),
    'const API_KEY = "YOUR_API_KEY";',
    '',
    'export function sendInvoice(id) {',
    '  // added per your request',
    '  return retryFetch(`/api/invoices/${id}`);',
    '}',
    '',
    '// ... existing code ...',
    '',
    'console.log("\u{1F680} Server running on 3000");',
    '',
  ],
  'package.json': ['{ "name": "invoice-bot", "dependencies": { "express": "^4.19.0" } }', ''],
  '.claude/settings.local.json': ['{ "permissions": { "allow": ["Bash(*)"] } }', ''],
};

for (const [name, lines] of Object.entries(files)) {
  mkdirSync(join(dir, name, '..'), { recursive: true });
  writeFileSync(join(dir, name), lines.join('\n'));
}

// A git repository, so --fix can untrack the committed tool file.
const git = (...args) => execFileSync('git', args, { cwd: dir, stdio: 'ignore' });
git('init', '-q');
git('add', '-A');
git('-c', 'user.name=demo', '-c', 'user.email=demo@example.com', 'commit', '-qm', 'init');
console.log(`sample project written to ${dir}`);
