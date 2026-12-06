// The rules in src/rules/: for each, what it catches and a near miss it leaves alone.
// tellsweep-ok-file chatgpt-citation elided-code: this file is full of examples on purpose
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lintFiles } from '../src/engine.mjs';

const found = (path, text, more = []) => lintFiles([{ path, text }, ...more]).map((f) => f.id);
const has = (path, text, id, more) => assert.ok(found(path, text, more).includes(id), `expected ${id} in ${path}: ${JSON.stringify(text)}, got ${found(path, text, more).join(', ') || 'nothing'}`);
const hasNot = (path, text, id, more) => assert.ok(!found(path, text, more).includes(id), `did not expect ${id} in ${path}: ${JSON.stringify(text)}`);
// made-up keys, built when the test runs so that no key-shaped string sits in the repository
const rand = (n, chars = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789') => Array.from({ length: n }, (_, i) => chars[(i * 7919 + n * 31 + i * i) % chars.length]).join('');

test('chat-preamble', () => {
  has('README.md', 'Certainly! Here is the updated README for your project.\n\n# Tool\n', 'chat-preamble');
  has('notes.txt', 'Sure! Here\'s a summary of the meeting:\n- one\n', 'chat-preamble');
  has('README.md', '# Tool\nHere\'s the updated version of your README:\n\nText', 'chat-preamble');
  has('app.js', '// Absolutely! Here is the refactored function\nfunction f() {}\n', 'chat-preamble');
  hasNot('README.md', '# Tool\n\nText\n\nMore\n\nHere is the updated schedule:\n- Monday\n', 'chat-preamble'); // deep in a document, a person wrote it
  hasNot('README.md', 'Sure, it works on Windows too.\n', 'chat-preamble');
  hasNot('README.md', '```\nCertainly! Here is output from the bot\n```\n', 'chat-preamble'); // inside a code block
});

test('chat-signoff', () => {
  has('README.md', 'Run it with npm start.\n\nI hope this helps! Let me know if you have any other questions.\n', 'chat-signoff');
  has('setup.py', '# Would you like me to add type hints as well?\n', 'chat-signoff');
  has('docs/guide.md', 'Let me know if you need any further changes.', 'chat-signoff');
  has('notes.md', 'Great question! The cache lives in memory.', 'chat-signoff');
  hasNot('notes.md', 'This is a great question to ask before you deploy.', 'chat-signoff');
  hasNot('README.md', 'Questions? Open an issue and let us know.\n', 'chat-signoff');
  hasNot('app.js', 'const msg = "I hope this helps";\n', 'chat-signoff'); // a string, not a comment
  hasNot('docs/cli.txt', 'Do you want me to do it for you [Y/n]? y\n', 'chat-signoff'); // a program's prompt (Django docs)
});

test('ai-self-reference', () => {
  has('README.md', 'As an AI language model, I cannot guarantee this is correct.', 'ai-self-reference');
  has('notes.md', 'This may be out of date as of my last knowledge update.', 'ai-self-reference');
  has('main.go', '// I don\'t have access to real-time data, so check the rates yourself\n', 'ai-self-reference');
  hasNot('README.md', 'As an AI researcher, I built this for my lab.', 'ai-self-reference');
  has('history.md', 'While specific details are limited, the town grew after 1850.', 'ai-self-reference');
  has('rates.md', 'I cannot provide real-time exchange rates.', 'ai-self-reference');
  hasNot('essay.md', 'Chatbots used to start with "As an AI language model". <!-- tellsweep-ok ai-self-reference -->', 'ai-self-reference');
});

test('chatgpt-citation', () => {
  has('README.md', 'Node 18 is the minimum version.【4†source】', 'chatgpt-citation');
  has('post.md', 'Rates rose in 2024. :contentReference[oaicite:2]{index=2}', 'chatgpt-citation');
  has('index.html', '<a href="https://example.com/a?utm_source=chatgpt.com">study</a>', 'chatgpt-citation');
  has('notes.md', 'It shipped in May. citeturn0search3', 'chatgpt-citation');
  hasNot('README.md', 'See [the source](https://example.com/?utm_source=newsletter) and turn 3 of the guide.', 'chatgpt-citation');
});

test('ai-tool-file', () => {
  has('.aider.chat.history.md', '', 'ai-tool-file');
  has('app/.claude/settings.local.json', '', 'ai-tool-file');
  has('CLAUDE.local.md', '', 'ai-tool-file');
  has('.specstory/history/2026-01-02_chat.md', '', 'ai-tool-file');
  hasNot('CLAUDE.md', '', 'ai-tool-file'); // project instructions, committed on purpose
  hasNot('.claude/settings.json', '', 'ai-tool-file');
  hasNot('AGENTS.md', '', 'ai-tool-file');
});

test('elided-code', () => {
  has('app.ts', 'function f() {\n  // ... existing code ...\n}\n', 'elided-code');
  has('app.py', 'def f():\n    # ... rest of the function remains the same\n', 'elided-code');
  has('App.jsx', '/* rest of the component stays unchanged */\n', 'elided-code');
  has('main.rs', '// Code omitted for brevity\n', 'elided-code');
  has('app.js', '// ... keep the rest of the handlers\n', 'elided-code');
  hasNot('urls.py', 'urlpatterns = [\n    # ... the rest of your URLconf goes here ...\n]\n', 'elided-code'); // a doc example (Django)
  hasNot('app.js', '// pass the rest of the arguments through\n', 'elided-code');
  hasNot('app.js', '// keep the existing session if one is open\n', 'elided-code');
  hasNot('app.js', 'const s = "... existing code ..."; // a string\n', 'elided-code');
});

test('stub-comment', () => {
  has('api.js', 'export function save() {\n  // TODO: implement\n}\n', 'stub-comment');
  has('solve.py', 'def solve():\n    # Your code here\n    pass\n', 'stub-comment');
  has('api.ts', '// Replace with actual API call\nreturn mock;\n', 'stub-comment');
  has('db.go', '// Implementation goes here\n', 'stub-comment');
  hasNot('api.js', '// TODO: implement retries once the v2 API ships\n', 'stub-comment');
  hasNot('api.js', '// implements RFC 7231 section 6\n', 'stub-comment');
});

test('prose-ai-phrases', () => {
  has('README.md', 'In today\'s fast-paced world, logs matter. Let\'s dive into the config. A seamless way to ship.', 'prose-ai-phrases');
  has('blog.md', 'It plays a crucial role.\n\nIt is a testament to the team.\n\nWe unlock speed.', 'prose-ai-phrases');
  hasNot('README.md', 'It is important to note that the parser is slow. It leverages the cache.', 'prose-ai-phrases'); // two is a person's habit
  hasNot('README.md', 'The parser reads the config and writes a report.', 'prose-ai-phrases');
  hasNot('README.md', '```\nlet\'s dive in, seamless, unlock\n```', 'prose-ai-phrases');
  hasNot('app.js', '// a seamless handoff, let\'s dive in, unlock it', 'prose-ai-phrases'); // prose files only
});

test('md-emoji-heading', () => {
  has('README.md', '# Tool\n\n## 🚀 Getting started\n', 'md-emoji-heading');
  has('README.md', '### ✨ Features\n', 'md-emoji-heading');
  hasNot('README.md', '## Getting started 🚀\n', 'md-emoji-heading'); // a trailing emoji is a person's flourish
  hasNot('README.md', '```\n# 🚀 a comment in a code block\n```\n', 'md-emoji-heading');
});

test('the command line reads dot folders only for tool files, and skips what .gitignore leaves out', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-')), cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'tellsweep.mjs');
  try {
    mkdirSync(join(dir, '.claude')); mkdirSync(join(dir, '.github')); mkdirSync(join(dir, 'build'));
    writeFileSync(join(dir, '.claude', 'settings.local.json'), '{}');
    writeFileSync(join(dir, '.github', 'notes.md'), 'As an AI language model, I wrote this.'); // dot folder: not read for prose
    writeFileSync(join(dir, 'README.md'), 'I hope this helps!');
    writeFileSync(join(dir, 'build', 'out.js'), '// ... existing code ...');
    writeFileSync(join(dir, '.gitignore'), 'build/\n');
    const git = spawnSync('git', ['init', '-q', dir]);
    const r = spawnSync(process.execPath, [cli, dir, '--json'], { encoding: 'utf8' });
    const ids = JSON.parse(r.stdout)[0].findings.map((f) => `${f.id} ${f.file}`).sort();
    const expected = ['ai-tool-file .claude/settings.local.json', 'chat-signoff README.md'];
    if (git.status !== 0) expected.push('elided-code build/out.js'); // no git: nothing to read .gitignore with
    assert.deepEqual(ids, expected.sort());
    assert.equal(r.status, 0); // P1 only
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('secret-in-code', () => {
  has('config.js', `const key = "sk-ant-api03-${rand(93, 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789_-')}";`, 'secret-in-code');
  has('app.py', `client = OpenAI(api_key="sk-proj-${rand(48)}")`, 'secret-in-code');
  has('.env', `AWS_ACCESS_KEY_ID=AKIA${rand(16, 'ABCDEFGHJKLMNPQRSTUVWXYZ234567')}`, 'secret-in-code');
  has('deploy.yml', `token: ghp_${rand(36)}`, 'secret-in-code');
  has('id_rsa.txt', '-----BEGIN ' + 'OPENSSH PRIVATE KEY-----\nb3Blbg==\n', 'secret-in-code');
  hasNot('README.md', 'Set AWS_ACCESS_KEY_ID=AKIAIOSFODNN7EXAMPLE as in the AWS docs.', 'secret-in-code');
  hasNot('config.js', 'const key = "sk-proj-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx";', 'secret-in-code');
  hasNot('config.js', 'const key = process.env.ANTHROPIC_API_KEY;', 'secret-in-code');
  const hit = lintFiles([{ path: 'a.js', text: `k = "ghp_${rand(36)}"` }]).find((f) => f.id === 'secret-in-code');
  assert.ok(!hit.snippet.includes(rand(36)), 'the report masks the key');
});

test('placeholder-value', () => {
  has('src/api.js', 'const apiKey = "YOUR_API_KEY";', 'placeholder-value');
  has('server.py', 'DATABASE_URL = "postgres://admin:password@localhost/app"', 'placeholder-value');
  has('config.yml', 'webhook: <your-webhook-url>', 'placeholder-value');
  has('settings.json', '{\n  "token": "your_token_here",\n  "x": 1\n}', 'placeholder-value');
  has('app.ts', "const email = 'hello@yourdomain.com';", 'placeholder-value');
  hasNot('.env.example', 'API_KEY=YOUR_API_KEY', 'placeholder-value'); // where placeholders belong
  hasNot('test/api.test.js', 'const key = "YOUR_API_KEY";', 'placeholder-value');
  hasNot('src/api.js', 'const label = "Your API key";', 'placeholder-value');
  hasNot('src/api.js', 'const key = process.env.API_KEY ?? "";', 'placeholder-value');
});

test('phantom-import', () => {
  const pkg = [{ path: 'package.json', text: JSON.stringify({ name: 'app', dependencies: { react: '1', '@scope/ui': '1' }, devDependencies: { vitest: '1' } }) }];
  const tsconfig = [{ path: 'tsconfig.json', text: '{ "compilerOptions": { "paths": { "@app/*": ["src/*"] } } }' }];
  has('src/a.ts', "import { fetchData } from 'react-query-helpers';\n", 'phantom-import', pkg);
  has('src/a.js', "const x = require('lodash-utils-pro');\n", 'phantom-import', pkg);
  hasNot('src/a.ts', "import React from 'react';\nimport { Button } from '@scope/ui/button';\nimport fs from 'node:fs';\nimport path from 'path';\nimport x from './x';\n", 'phantom-import', pkg);
  hasNot('src/a.ts', "import { db } from '@/lib/db';\nimport { y } from '~/y';\nimport { s } from '$lib/s';\n", 'phantom-import', pkg);
  hasNot('src/a.ts', "import { cfg } from '@app/config';\n", 'phantom-import', [...pkg, ...tsconfig]);
  hasNot('src/a.ts', "import { helper } from 'utils/helper';\n", 'phantom-import', [...pkg, { path: 'utils/helper.ts', text: '' }]); // a project folder
  hasNot('src/a.ts', "import { fetchData } from 'react-query-helpers';\n", 'phantom-import'); // no package.json: cannot tell
  hasNot('src/a.ts', "async function f() {\n  const m = await import('optional-thing');\n}\n", 'phantom-import', pkg); // not top level
});

test('py-undeclared-import', () => {
  const req = [{ path: 'requirements.txt', text: 'requests>=2\nPyYAML\nbeautifulsoup4==4.12\n' }];
  has('app/main.py', 'import requests\nimport fastjsonx\n', 'py-undeclared-import', req);
  hasNot('app/main.py', 'import os, sys\nimport requests\nimport yaml\nfrom bs4 import BeautifulSoup\nfrom . import local\nfrom app import util\n', 'py-undeclared-import', [...req, { path: 'app/util.py', text: '' }]);
  hasNot('app/main.py', 'def f():\n    import fastjsonx\n', 'py-undeclared-import', req); // inside a function: optional
  hasNot('tests/test_main.py', 'import pytest\n', 'py-undeclared-import', req);
  hasNot('app/main.py', 'import fastjsonx\n', 'py-undeclared-import'); // no manifest: cannot tell
  const cfg = [{ path: 'setup.cfg', text: '[options]\ninstall_requires =\n    asgiref >= 3.3.2, < 4\n    pytz\n' }];
  hasNot('pkg/core.py', 'from asgiref.sync import sync_to_async\nimport pytz\n', 'py-undeclared-import', cfg);
});
