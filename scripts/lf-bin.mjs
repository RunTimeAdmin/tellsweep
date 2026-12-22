// Gives the CLI entry Unix line ends before npm packs it ("prepack" in package.json, which `npm publish` runs too).
// A Windows checkout has CRLF, and a published "#!/usr/bin/env node\r" fails on Linux and macOS with
// "env: 'node\r': No such file or directory". npm and pnpm repair that at install time; Yarn 1 doesn't.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const entry = join(dirname(fileURLToPath(import.meta.url)), '..', 'tellsweep.mjs');
const text = readFileSync(entry, 'utf8');
if (text.includes('\r\n')) writeFileSync(entry, text.replaceAll('\r\n', '\n'));
