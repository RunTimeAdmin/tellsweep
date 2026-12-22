import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

test('npm pack gives the CLI entry Unix line ends, also from a CRLF checkout', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-pack-'));
  try {
    for (const name of ['package.json', 'scripts']) cpSync(join(root, name), join(dir, name), { recursive: true });
    const lf = readFileSync(join(root, 'tellsweep.mjs'), 'utf8').replaceAll('\r\n', '\n');
    writeFileSync(join(dir, 'tellsweep.mjs'), lf.replaceAll('\n', '\r\n'));
    execSync('npm pack --silent', { cwd: dir, stdio: 'pipe' });
    const { version } = JSON.parse(readFileSync(join(dir, 'package.json'), 'utf8'));
    execSync(`tar -xzf tellsweep-${version}.tgz`, { cwd: dir });
    assert.equal(readFileSync(join(dir, 'package', 'tellsweep.mjs'), 'utf8'), lf);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
