import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = file => readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');

// npm, the GitHub Marketplace, the README and the docs site each keep their own copy of this line
test('the one-line description is the same everywhere it is published', () => {
  const line = read('action.yml').match(/^description: (.+)$/m)[1].trim();
  assert.ok(line.length <= 125, `the Marketplace line should stay short, this one is ${line.length} characters`);
  assert.ok(JSON.parse(read('package.json')).description.startsWith(line), 'package.json');
  assert.equal(read('docs/_config.yml').match(/^description: (.+)$/m)[1].trim(), line, 'docs/_config.yml');
  for (const file of ['README.md', 'docs/index.md']) {
    assert.ok(read(file).replace(/\s+/g, ' ').includes(line), file);
  }
});
