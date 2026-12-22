import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, execSync } from 'node:child_process';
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

test('packing a CRLF checkout leaves git status clean, and a real edit unstaged', () => {
  const dir = mkdtempSync(join(tmpdir(), 'tellsweep-pack-git-'));
  const git = (...args) => execFileSync('git', args, { cwd: dir, encoding: 'utf8', stdio: 'pipe' });
  const entry = join(dir, 'tellsweep.mjs');
  const pack = () => execFileSync(process.execPath, ['scripts/lf-bin.mjs'], { cwd: dir });
  try {
    cpSync(join(root, 'scripts'), join(dir, 'scripts'), { recursive: true });
    const crlf = readFileSync(join(root, 'tellsweep.mjs'), 'utf8').replaceAll('\r\n', '\n').replaceAll('\n', '\r\n');
    writeFileSync(entry, crlf);
    git('init', '-q');
    git('config', 'core.autocrlf', 'true');
    git('add', '.');
    git('-c', 'user.name=t', '-c', 'user.email=t@example.com', '-c', 'commit.gpgsign=false', 'commit', '-qm', 'x');
    assert.equal(git('status', '--short'), '');
    pack();
    assert.ok(!readFileSync(entry, 'utf8').includes('\r'));
    assert.equal(git('status', '--short'), '');
    writeFileSync(entry, `${crlf}// an edit\r\n`);
    pack();
    assert.equal(git('status', '--short'), ' M tellsweep.mjs\n');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
