// Keeps the version in the copy-paste examples in step with package.json, so nobody copies an old release.
// npm runs this during `npm version` (the "version" script in package.json), after it bumps package.json and
// before it commits and tags, so the new tag's README already points at the new tag.
//   node scripts/sync-version.mjs          rewrite the examples to package.json's version
//   node scripts/sync-version.mjs --check  only report; exit 1 if any is out of step (the tests run this)
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const FILES = ['README.md', 'examples/tellsweep.yml'];
const PIN = /RunTimeAdmin\/tellsweep@v\d+\.\d+\.\d+/g;
// the pre-commit example's `rev:` line, which sits right under the repository URL
const REV = /(repo: https:\/\/github\.com\/RunTimeAdmin\/tellsweep\n\s*rev: )v\d+\.\d+\.\d+/g;

export function stale(version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version) {
  const want = `RunTimeAdmin/tellsweep@v${version}`, out = [];
  for (const f of FILES) {
    const text = readFileSync(join(root, f), 'utf8');
    for (const m of text.matchAll(PIN)) if (m[0] !== want) out.push({ file: f, found: m[0], want });
    for (const m of text.matchAll(REV)) if (!m[0].endsWith(`v${version}`)) out.push({ file: f, found: m[0].split('rev: ')[1], want: `rev: v${version}` });
  }
  return out;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1];
if (isMain) {
  const version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version;
  if (process.argv.includes('--check')) {
    const s = stale(version);
    for (const x of s) console.log(`${x.file}: ${x.found}, should be ${x.want}`);
    process.exitCode = s.length ? 1 : 0;
  } else {
    for (const f of FILES) {
      const p = join(root, f), text = readFileSync(p, 'utf8'), next = text.replace(PIN, `RunTimeAdmin/tellsweep@v${version}`).replace(REV, `$1v${version}`);
      if (next !== text) { writeFileSync(p, next); console.log(`${f}: now pins v${version}`); }
    }
  }
}
