// .tellsweeprc.schema.json must list every rule and every setting src/config.mjs accepts.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { schema, SCHEMA_PATH } from '../scripts/make-schema.mjs';
import { configProblems } from '../src/config.mjs';

test('the config schema is current (node scripts/make-schema.mjs rewrites it)', () => {
  assert.deepEqual(JSON.parse(readFileSync(SCHEMA_PATH, 'utf8')), schema());
});

test('every setting in the schema is one the config reader accepts, and no other', () => {
  const s = schema();
  const sample = { failOn: 'P1', format: 'json', maxWarnings: 3, baseline: 'b.json', requireReason: true, preset: 'agent', ignore: ['x/'], rules: {}, overrides: [] };
  assert.deepEqual(Object.keys(s.properties).filter((k) => k !== '$schema' && k !== '//').sort(), Object.keys(sample).sort());
  assert.deepEqual(configProblems({ ...sample, $schema: 'x' }, () => true), []);
});
