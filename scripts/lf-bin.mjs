// Gives the CLI entry Unix line ends before npm packs it ("prepack" in package.json, which `npm publish` runs too).
// A Windows checkout can have CRLF, and a published "#!/usr/bin/env node\r" fails on Linux and macOS with
// "env: 'node\r': No such file or directory". npm and pnpm repair that at install time; Yarn 1 doesn't.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const entry = join(root, 'tellsweep.mjs');
const text = readFileSync(entry, 'utf8');
if (text.includes('\r\n')) {
  writeFileSync(entry, text.replaceAll('\r\n', '\n'));
  // Git remembers the size of the CRLF file and calls the new one modified, though the content it tracks is the
  // same, and then `git pull` and `npm version` refuse to run. Tell it the new size, unless there is a real edit.
  const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: 'pipe' }).trim();
  try {
    if (git('hash-object', 'tellsweep.mjs') === git('rev-parse', ':tellsweep.mjs')) git('update-index', 'tellsweep.mjs');
  } catch { /* not a git checkout, or no git: nothing to tell */ }
}
