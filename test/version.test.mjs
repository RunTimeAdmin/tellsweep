// The copy-paste examples must pin the release in package.json, or people copy an old Action.
// `npm version` keeps them in step (scripts/sync-version.mjs); this catches a hand edit that doesn't.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stale } from '../scripts/sync-version.mjs';

test('README and the example workflow pin the current release', () => {
  assert.deepEqual(stale(), [], 'run node scripts/sync-version.mjs');
});
