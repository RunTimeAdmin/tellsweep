// Keeps the version in the copy-paste examples in step with package.json, so nobody copies an old release.
// npm runs this during `npm version` (the "version" script in package.json), after it bumps package.json and
// before it commits and tags, so the new tag's README already points at the new tag.
//   node scripts/sync-version.mjs          rewrite the examples to package.json's version
//   node scripts/sync-version.mjs --check  only report; exit 1 if any is out of step (the tests run this)
// It also turns CHANGELOG.md's "## Unreleased" heading into the new release's, with today's date, and opens a fresh
// Unreleased section above it.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
export const FILES = ['README.md', 'docs/usage.md', 'examples/tellsweep.yml', '.pre-commit-hooks.yaml'];
const PIN = /RunTimeAdmin\/tellsweep@v\d+\.\d+\.\d+/g;
// the pre-commit example's `rev:` line, which sits right under the repository URL. \r?\n, not \n: on a Windows
// checkout the README has CRLF line endings, and 0.10.0 shipped with a stale rev because of it. [#\s]* and not
// \s*: in .pre-commit-hooks.yaml the example is a comment, so each line starts with #.
export const REV = /(repo: https:\/\/github\.com\/RunTimeAdmin\/tellsweep\r?\n[#\s]*rev: )v\d+\.\d+\.\d+/g;

const CHANGELOG = join(root, 'CHANGELOG.md');
// the Claude Code plugin's manifest: Claude Code only offers an update when this version changes
const PLUGIN = join(root, '.claude-plugin/plugin.json');
const pluginVersion = () => JSON.parse(readFileSync(PLUGIN, 'utf8')).version;
const released = (text, version) => text.includes(`## [${version}]`);

/* CHANGELOG.md with its Unreleased section named for this release, or the text unchanged if there is nothing to do */
export function releaseChangelog(text, version, date = new Date().toISOString().slice(0, 10)) {
  if (released(text, version) || !/^## Unreleased$/m.test(text)) return text;
  const head = `## [${version}](https://github.com/RunTimeAdmin/tellsweep/releases/tag/v${version}) - ${date}`;
  return text.replace(/^## Unreleased$/m, `## Unreleased\n\n${head}`);
}

export function stale(version = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).version) {
  const want = `RunTimeAdmin/tellsweep@v${version}`, out = [];
  for (const f of FILES) {
    const text = readFileSync(join(root, f), 'utf8');
    for (const m of text.matchAll(PIN)) if (m[0] !== want) out.push({ file: f, found: m[0], want });
    for (const m of text.matchAll(REV)) if (!m[0].endsWith(`v${version}`)) out.push({ file: f, found: m[0].split('rev: ')[1], want: `rev: v${version}` });
  }
  if (pluginVersion() !== version) out.push({ file: '.claude-plugin/plugin.json', found: pluginVersion(), want: version });
  if (!released(readFileSync(CHANGELOG, 'utf8'), version)) out.push({ file: 'CHANGELOG.md', found: 'no section', want: `## [${version}]` });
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
    const manifest = readFileSync(PLUGIN, 'utf8'), bumped = manifest.replace(/("version": )"[^"]*"/, `$1"${version}"`);
    if (bumped !== manifest) { writeFileSync(PLUGIN, bumped); console.log(`.claude-plugin/plugin.json: now version ${version}`); }
    const log = readFileSync(CHANGELOG, 'utf8'), next = releaseChangelog(log, version);
    if (next !== log) { writeFileSync(CHANGELOG, next); console.log(`CHANGELOG.md: Unreleased is now ${version}`); }
  }
}
