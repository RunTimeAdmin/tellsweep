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

test('the pre-commit rev is found with Windows line endings too', async () => {
  const { REV } = await import('../scripts/sync-version.mjs');
  const lf = '- repo: https://github.com/RunTimeAdmin/tellsweep\n  rev: v0.9.0\n';
  for (const text of [lf, lf.replace(/\n/g, '\r\n')]) {
    assert.equal(text.replace(REV, '$1v1.2.3').includes('rev: v1.2.3'), true, JSON.stringify(text));
  }
});
