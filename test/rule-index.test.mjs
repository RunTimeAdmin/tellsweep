// docs/rules.md is generated from the rule catalog; it must match it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ruleIndex, INDEX_PATH } from '../scripts/make-rule-index.mjs';
import { RULE_INFO } from '../src/engine.mjs';

test('docs/rules.md is current (node scripts/make-rule-index.mjs rewrites it)', () => {
  assert.equal(readFileSync(INDEX_PATH, 'utf8').replace(/\r\n/g, '\n'), ruleIndex());
});

test('every rule has a category, a release, a fix mode and a docs link', () => {
  for (const r of Object.values(RULE_INFO)) {
    assert.ok(r.category && /^\d+\.\d+\.\d+$/.test(r.since) && ['removes', 'untracks', false].includes(r.fixable), r.id);
    assert.match(r.docs, new RegExp(`docs/rules\\.md#${r.id}$`));
  }
});
