// The copy-paste examples must pin the release in package.json, or people copy an old Action.
// `npm version` keeps them in step (scripts/sync-version.mjs); this catches a hand edit that doesn't.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stale } from '../scripts/sync-version.mjs';

test('README and the example workflow pin the current release', () => {
  assert.deepEqual(stale(), [], 'run node scripts/sync-version.mjs');
});

test('npm version names the Unreleased changelog section for the new release', async () => {
  const { releaseChangelog } = await import('../scripts/sync-version.mjs');
  const before = '# Changelog\n\n## Unreleased\n\n- New thing.\n\n## [1.0.0](x) - 2026-01-01\n';
  const after = releaseChangelog(before, '1.1.0', '2026-02-02');
  assert.match(after, /## Unreleased\n\n## \[1\.1\.0\]\(https:\/\/github\.com\/RunTimeAdmin\/tellsweep\/releases\/tag\/v1\.1\.0\) - 2026-02-02\n\n- New thing\./);
  assert.equal(releaseChangelog(after, '1.1.0'), after); // once is enough
});
