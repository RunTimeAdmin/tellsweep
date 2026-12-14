#!/usr/bin/env node
// The notes for one release, cut from CHANGELOG.md: the lines under its "## [x.y.z](...)" heading, up to the next
// heading. The release workflow (.github/workflows/release.yml) puts them on the GitHub Release.
//   node scripts/release-notes.mjs 0.22.0
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export function notesFor(changelog, version) {
  const lines = changelog.replace(/\r\n/g, '\n').split('\n');
  const start = lines.findIndex((l) => l.startsWith(`## [${version}]`));
  if (start < 0) return null;
  const end = lines.findIndex((l, i) => i > start && l.startsWith('## '));
  return lines.slice(start + 1, end < 0 ? undefined : end).join('\n').trim() + '\n';
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const version = (process.argv[2] || '').replace(/^v/, '');
  const notes = notesFor(readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8'), version);
  if (!notes) { console.error(`CHANGELOG.md has no section for ${version || '(no version given)'}`); process.exit(1); }
  process.stdout.write(notes);
}
