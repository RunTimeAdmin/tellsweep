// src/toml.mjs: the TOML that Codex's config can hold, and text that isn't TOML.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseToml } from '../src/toml.mjs';
import { lintFiles } from '../src/engine.mjs';

const read = (t) => JSON.parse(JSON.stringify(parseToml(t).data));

test('reads tables, dotted keys, arrays of tables, inline tables and every kind of string', () => {
  assert.deepEqual(read('a.b."c d" = 1\n[t.u]\nx = true\n[[p]]\nn = 1\n[[p]]\nn = 2\n[p.q]\nr = "s"\n'),
    { a: { b: { 'c d': '1' } }, t: { u: { x: true } }, p: [{ n: '1' }, { n: '2', q: { r: 's' } }] });
  assert.deepEqual(read('a = "\\u0041\\t\\"#"\nb = \'C:\\new\'\nc = """\none \\\n   two""""\nd = \'\'\'\n\\x\'\'\'\ne = ""\nf = """"""\n'),
    { a: 'A\t"#', b: 'C:\\new', c: 'one two"', d: '\\x', e: '', f: '' });
  assert.deepEqual(read('a = [ 1, # one\n [2, "x"],\n]\nb = { c = [], d.e = false, }\nd = 1979-05-27 07:32:00Z # when\nn = -1_000.5e3'),
    { a: ['1', ['2', 'x']], b: { c: [], d: { e: false } }, d: '1979-05-27 07:32:00Z', n: '-1_000.5e3' });
  assert.deepEqual(read('\ufeff\r\n# only a comment\r\n'), {});
});

test('throws on text that is not TOML', () => {
  for (const t of ['a', 'a =', 'a = "x', 'a = "x\ny"', 'a = [1 2]', 'a = [1', 'a = {b = 1', '[a', '[a]]', 'a = 1 b = 2', 'a = "\\q"', 'a = "\\UFFFFFFFF"', '{"a": 1}', 'a = 1\na.b = 2', `a = ${'['.repeat(5000)}`]) assert.throws(() => parseToml(t), SyntaxError, t.slice(0, 20));
});

test('keys named like object internals are plain keys, and odd values never stop a scan', () => {
  const { data } = parseToml('[__proto__]\npolluted = true\n[constructor]\na = 1\n');
  assert.equal({}.polluted, undefined);
  assert.equal(data.polluted, undefined);
  assert.deepEqual(Object.keys(data), ['__proto__', 'constructor']);
  for (const key of ['args', 'alwaysAllow']) assert.doesNotThrow(() => lintFiles([{ path: '.mcp.json', text: `{"mcpServers":{"x":{"command":"npx","${key}":[{"toString":1}]}}}` }]), key);
  for (const body of ['args = [{ __proto__ = 1, toString = 2 }]', 'args = "x"\nenv = "y"\nhttp_headers = "z"\noauth = 1', 'tools = [1]\nenabled_tools = 3\ndefault_tools_approval_mode = ["approve"]', 'tools.bash = "approve"', 'command = { path = 1 }'])
    assert.doesNotThrow(() => lintFiles([{ path: '.codex/config.toml', text: `[mcp_servers.x]\ncommand = "npx"\n${body}\n` }, { path: '.codex/config.toml', text: `mcp_servers = 1\n` }]), body);
});

test('a long file is read in linear time', () => {
  const n = 200_000;
  for (const t of [`a = "${'\\\\'.repeat(n)}"`, `a = ${'"'.repeat(n)}`, `a = [${'1,'.repeat(n)}`, '#\n'.repeat(n), ' '.repeat(n) + '=', `a = """${'\\\n'.repeat(n)}`, `${'a.'.repeat(n)}`, 'a '.repeat(n)]) {
    const start = process.hrtime.bigint();
    try { parseToml(t); } catch (e) { assert.ok(e instanceof SyntaxError, String(e)); }
    assert.ok(Number(process.hrtime.bigint() - start) / 1e6 < 2000, t.slice(0, 12));
  }
});
