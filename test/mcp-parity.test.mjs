// The mcp-* rules against the risk cases that RunTimeAdmin/mcpshield-action keeps for its own scorer, so the two agree
// on what is wrong with an MCP config. test/fixtures/mcpshield-risk-scoring-cases.json is a copy of that repository's
// test-fixtures/risk_scoring_cases.json (MIT, LICENSES/mcpshield-action-MIT.txt). mcpshield adds up a score for a server;
// tellsweep reports findings. So each case says which rules must fire, or why tellsweep stays quiet on purpose. Copy a
// newer file over the fixture and a case that isn't listed here fails.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { lintFiles } from '../src/engine.mjs';

const CASES = JSON.parse(readFileSync(new URL('./fixtures/mcpshield-risk-scoring-cases.json', import.meta.url), 'utf8'));
const KEY = 'mcp-inline-secret', SHELL = 'mcp-shell-wrapper', BROAD = 'mcp-broad-filesystem';
const NAMES_ONLY = 'the names of env variables say nothing: reading them from the environment is the advice';
const LIVE = 'seen only by asking a running server, and tellsweep makes no network calls';
const MASKED = 'the key was already masked before upload, so the config holds no secret';
const CAPABILITY = 'mcpshield scores this low: a capability, not a mistake in the config';

const EXPECT = {
  'clean custom server': [],
  'filesystem + home scope': [BROAD],
  'direct shell command': [SHELL],
  'docker run': CAPABILITY,
  'sudo elevated': CAPABILITY,
  'sensitive env vars': NAMES_ONLY,
  'risky tools': LIVE,
  'tool poisoning': LIVE,
  'critical combo': [BROAD],
  'hardcoded openai key in command': [KEY],
  'postgres with embedded credentials': [KEY],
  'aws key with shell': [SHELL], // the key is the sample from AWS's own documentation
  'remote url with key in path': [KEY],
  'remote url with key in query': [KEY],
  'remote url with password in userinfo': [KEY],
  'remote header with literal bearer token': [KEY],
  'header pair separated by a CRLF line break': [KEY],
  'remote header from env reference': [],
  'mcp-remote with key in url and header': [KEY, KEY],
  'uuid in remote url path': [KEY],
  'vendor key in url query counted once': [KEY],
  'secrets masked by the agent before upload': MASKED,
  'clean remote url': [],
  'local http server open to DNS rebinding': LIVE,
  'rebinding scored apart from poisoning': LIVE,
  'local http server listening on the network': LIVE,
  'exposure scored apart from rebinding': LIVE,
  'a finding of a kind this version does not know is not scored': [],
  'openai project key in command': [KEY],
  'openrouter key in command': [KEY],
  'groq key in command': [KEY],
  'xai key in command': [KEY],
  'posthog personal key in command': [KEY],
  'key of no known format after a credential flag': [KEY],
  'credential set inline before a docker image': [KEY],
  'credential flag given an env reference': [],
  'token limit is not a credential': [],
  'key file path is not a credential': [],
  'argument masked by the agent before upload': MASKED,
  'camel case token argument': [KEY],
  'masked vendor key inside a credential argument counted once': MASKED,
  'key in an env value': MASKED,
  'key in an env value with no command': MASKED,
  'same key in the command and an env value counted once': MASKED,
  'three kinds of key across the command and env count as two': MASKED,
  'env secret type this engine does not know': [],
  'Redis URL with only a password': [KEY],
  'database URL with an env reference for its password': [],
  'database password that looks like a reference': [KEY],
};

// mcpshield keeps a server as one line; a config keeps it as a url with headers, or a command with arguments
function serverOf({ command, scope, server_type: type, env_vars: names }) {
  const env = Object.fromEntries(names.map((n) => [n, `\${${n}}`]));
  if (!command) return { command: type ?? 'node', env };
  const line = /^(.*?) --header "?(.*?)"?$/s.exec(command), rest = (line ? line[1] : command).split(/\s+/);
  if (/^https?:/.test(rest[0])) return { url: rest[0], ...(line && { headers: { [line[2].split(': ')[0]]: line[2].split(': ')[1] } }) };
  const args = [...rest.slice(1), ...(line ? ['--header', line[2]] : [])];
  if (scope && !args.includes(scope)) args.push(type, scope);
  return { command: rest[0], args, env };
}
const scan = (server, path = '.mcp.json') => lintFiles([{ path, text: JSON.stringify({ mcpServers: { s: server } }, null, 2) }]);
const risks = (findings) => findings.map((f) => f.id).filter((id) => [KEY, SHELL, BROAD].includes(id)).sort();

test('every mcpshield risk case is listed, and nothing else', () => {
  assert.deepEqual(Object.keys(EXPECT).sort(), CASES.map((c) => c.name).sort());
});

for (const c of CASES) {
  test(`mcpshield: ${c.name}`, () => {
    const want = EXPECT[c.name];
    assert.deepEqual(risks(scan(serverOf(c))), typeof want === 'string' ? [] : [...want].sort());
  });
}

test('a high or critical mcpshield case is caught, unless the config can\'t show it', () => {
  for (const c of CASES.filter((x) => /high|critical/.test(x.expected_level))) {
    if (EXPECT[c.name] !== LIVE && EXPECT[c.name] !== MASKED) assert.ok(EXPECT[c.name].length, c.name);
  }
});

// made up when the test runs, so that no key-shaped string sits in the repository
const key = ['q8Zr3TnW', '1vKx7YpL', '5dHs2MbQ'].join(''), uuid = ['7f9c24e8', '3b1a', '4d6e', '9f02', '5c8e1a7b4d30'].join('-');

test('no finding prints the secret, whichever rule reports it', () => {
  const servers = [
    { url: `https://mcp.acme.io/k/${key}/mcp` }, { url: `https://mcp.acme.io/mcp?exaApiKey=${key}` }, { serverUrl: `https://me:${key}@mcp.acme.io/mcp` },
    { httpUrl: `https://mcp.acme.io/s/${uuid}/mcp` }, { url: 'https://mcp.acme.io/mcp', headers: { Cookie: key } },
    { command: 'npx', args: ['-y', 'x-mcp', '--api-key', key] }, { command: 'npx', args: ['-y', 'x-mcp', `--api-key=${key}`] },
    { command: 'npx', args: ['mcp-remote', 'https://mcp.acme.io/mcp', '--header', `Authorization: Bearer ${key}`] },
    { command: `npx -y x-mcp --githubToken ${key}` }, { command: 'docker', args: ['run', '-e', `API_KEY=${key}`, 'acme/mcp'] },
    { command: 'bash', args: ['-c', `API_KEY=${key} npx x-mcp`] }, { command: 'bash', args: ['-c', `npx x-mcp --token "${key}"`] },
    { command: 'sh', args: ['-c', `curl -H "Authorization: Bearer ${key}" https://acme.io`] },
    { command: 'uvx', args: ['--from', `git+https://me:${key}@git.acme.io/x-mcp`, 'x-mcp'] },
    { command: 'x', env: { DATABASE_URL: `postgresql://app:${key}@db.acme.io/app` } }, { command: 'x', env: { HEADERS: `{"Authorization": "Bearer ${key}"}` } },
  ];
  for (const s of servers) {
    const found = scan(s), secret = JSON.stringify(s).includes(uuid) ? uuid : key;
    assert.ok(found.some((f) => f.id === KEY), JSON.stringify(s));
    for (const f of found) assert.ok(!f.snippet.includes(secret.slice(4, 14)), `${f.id}: ${f.snippet}`);
  }
  // a password too short to read as live is still not quoted by the shell rule
  const [shell] = scan({ command: 'bash', args: ['-c', 'DB_PASSWORD=hunter2 npx x-mcp@1.0.0'] }).filter((f) => f.id === SHELL);
  assert.match(shell.snippet, /DB_PASSWORD=\*\*\*/);
  // and a reference stays readable
  const [ref] = scan({ command: 'bash', args: ['-lc', 'TOKEN="${GH_TOKEN:-$T}"; exec x'] }).filter((f) => f.id === SHELL);
  assert.match(ref.snippet, /TOKEN="\$\{GH_TOKEN:-\$T\}"/);
});

test('mcp-inline-secret leaves references, public keys, ids and local databases alone', () => {
  const clean = [
    { url: 'https://mcp.acme.io/mcp?apiKey=${API_KEY}' }, { url: 'https://mcp.acme.io/mcp?api_key=YOUR_API_KEY_HERE_123' }, { url: `https://mcp.acme.io/projects/${uuid}/mcp` },
    { url: `https://mcp.vercel.com/team_${key}/prj_${key}` }, { url: `http://127.0.0.1:4040/mcp/${uuid}` }, { url: 'https://mcp.supabase.com/mcp?project_ref=abcdefghijklmnopqrst&features=docs%2Cdatabase' },
    { command: 'npx', args: ['x-mcp', '--api-key', '${env:API_KEY}'] }, { command: 'npx', args: ['x-mcp', '--public-key', key] }, { command: 'npx', args: ['x-mcp', '--max-tokens', '100000'] },
    { command: 'npx', args: ['x-mcp', '--token', '--verbose'] }, { command: 'npx', args: ['x-mcp', '--env-keys-file', `./${key}.keys`] },
    { command: 'npx', args: ['x-mcp', `https://github.com/acme/x/archive/${uuid.replace(/-/g, '')}.zip`] }, { command: 'npx', args: ['mcp-remote', 'https://mcp.acme.io/mcp', '--header', 'Authorization:${AUTH_HEADER}'] },
    { command: 'x', args: ['postgresql://postgres:postgres@localhost:5432/app', 'postgresql://app:changeme@db:5432/app', `postgresql://app:${key}@localhost:5432/app`, 'postgresql://app:${DB_PASSWORD}@db.acme.io/app'] },
    { command: 'x', env: { SUPABASE_ANON_KEY: key, GDRIVE_CREDENTIALS_PATH: `C:\\keys\\${key}.json`, LOG_LEVEL: key, STRIPE_KEY: `pk_live_${key}` } },
  ];
  for (const s of clean) assert.ok(!risks(scan(s)).includes(KEY), JSON.stringify(s));
});

test('mcp-broad-filesystem', () => {
  const pkg = '@modelcontextprotocol/server-filesystem@2025.11.25', fs = (...folders) => ({ command: 'npx', args: ['-y', pkg, ...folders] });
  for (const f of ['/', 'C:\\', 'd:/', '/mnt/c', '/home', '/Users/', 'C:\\Users', '~', '~/', '$HOME', '${HOME}', '${env:HOME}', '${userHome}', '%USERPROFILE%', '/home/me', '/Users/me/', 'C:\\Users\\me', '/mnt/c/Users/me',
    '/root', '/etc', '~/.ssh', '/home/me/.aws/sso', '~/.config', '${DIR:-$HOME}', '--root=/']) assert.ok(risks(scan(fs('./docs', f))).includes(BROAD), f);
  for (const f of ['.', './docs', '${workspaceFolder}', '/home/me/projects/app', '/Users/me/Desktop', 'C:\\Users\\me\\code', '~/notes', '/tmp', '/workspace', '/etc/nginx', '/home/me/.config/fish', '${CLAUDE_PROJECT_DIR:-.}', '${DOCS_DIR}', '/path/to/allowed'])
    assert.ok(!risks(scan(fs(f))).includes(BROAD), f);
  // in a container only the mount is a folder of yours
  const docker = (...args) => ({ command: 'docker', args: ['run', '-i', '--rm', ...args, 'mcp/filesystem', '/'] });
  for (const a of [['-v', '/:/host'], ['--volume=/home/me:/data:ro'], ['--mount', 'type=bind,src=/Users/me,dst=/projects'], ['-v', 'C:\\:/c'], ['-v', '${HOME}:/home']]) assert.ok(risks(scan(docker(...a))).includes(BROAD), a.join(' '));
  for (const a of [[], ['-v', './docs:/projects'], ['--mount', 'type=bind,src=/Users/me/Desktop,dst=/projects'], ['-v', '${PWD}:/data']]) assert.ok(!risks(scan(docker(...a))).includes(BROAD), a.join(' '));
  assert.deepEqual(risks(scan({ command: 'node', args: ['server.js', '/'] })), []); // not a filesystem server: a route, a prefix
  assert.ok(risks(scan(fs('/'), 'cline_mcp_settings.json')).includes(BROAD));
  assert.ok(lintFiles([{ path: '.codex/config.toml', text: `[mcp_servers.files]\ncommand = "npx"\nargs = ["${pkg}", "/"]\n` }]).some((f) => f.id === BROAD));
});

test('a long config line is read in a moment', () => {
  for (const s of ['a=', '-', 'x://', '/k', '"a ', ':@', '${', 'key ', '&a=', 'Bearer ', '<', '${}']) {
    const start = process.hrtime.bigint();
    scan({ command: 'bash', args: ['-c', s.repeat(40000)], url: `https://a/${s.repeat(40000)}`, env: { A: s.repeat(40000) } });
    scan({ command: 'docker', args: ['run', '-v', s.repeat(40000), 'mcp/filesystem'] });
    const ms = Number(process.hrtime.bigint() - start) / 1e6;
    assert.ok(ms < 3000, `${JSON.stringify(s)} took ${Math.round(ms)} ms`);
  }
});

test('every mcp-* fix says what to write instead', async () => {
  const { default: rules } = await import('../src/rules/index.mjs');
  for (const r of rules.filter((x) => x.category === 'mcp')) assert.match(r.fix, /"[^"]+"|npx\.cmd/, r.id);
});
