// The before-and-after samples in bench/samples/ (node bench/samples.mjs prints them as a table), and .tellsweepignore.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runSamples } from '../bench/samples.mjs';
import { ignoreMatcher } from '../tellsweep.mjs';

for (const r of runSamples()) {
  test(`sample ${r.name}`, () => {
    assert.deepEqual(r.missed, [], `tellsweep missed ${r.missed.join(', ')} in the "before"`);
    assert.deepEqual(r.leftover, [], `the "after" still has findings: ${r.leftover.join('; ')}`);
    assert.notEqual(r.fixOk, false, '--fix does not turn "before" into "after"');
  });
}

test('.tellsweepignore patterns', () => {
  const m = ignoreMatcher('# fixtures\nbench/samples/\nfixtures\n**/*.snap\ndocs/*.html\n');
  for (const p of ['bench/samples/a/b.md', 'fixtures/a.js', 'a/b/c.snap', 'x.snap', 'docs/a.html']) assert.ok(m(p), p);
  for (const p of ['bench/samplesx', 'src/fixtures/a.js', 'docs/sub/a.html', 'src/a.js']) assert.ok(!m(p), p);
});

test('the command line skips what .tellsweepignore lists', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-ignore-')), cli = join(dirname(fileURLToPath(import.meta.url)), '..', 'tellsweep.mjs');
  try {
    mkdirSync(join(dir, 'fixtures'));
    writeFileSync(join(dir, 'fixtures', 'reply.md'), 'I hope this helps!\n');
    writeFileSync(join(dir, 'notes.md'), 'I hope this helps!\n');
    writeFileSync(join(dir, '.tellsweepignore'), 'fixtures/\n');
    const r = spawnSync(process.execPath, [cli, dir, '--json'], { encoding: 'utf8' });
    assert.deepEqual(JSON.parse(r.stdout)[0].findings.map((f) => f.file), ['notes.md']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
