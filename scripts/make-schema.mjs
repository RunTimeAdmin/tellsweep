// Writes .tellsweeprc.schema.json, the JSON Schema for .tellsweeprc.json, so editors can complete and check it.
// The rule names come from the rule catalog, so run this after adding a rule (test/config-schema.test.mjs fails
// until you do).
//   node scripts/make-schema.mjs
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { RULES } from '../src/engine.mjs';
import { PRESETS } from '../src/presets.mjs';
import { RENAMED } from '../src/renamed.mjs';

export const SCHEMA_PATH = join(dirname(fileURLToPath(import.meta.url)), '..', '.tellsweeprc.schema.json');

export function schema() {
  const rules = {
    type: 'object',
    description: 'Rule name to level: P0 (must fix), P1 (should fix), P2 (nice to fix), or "off".',
    // an old id still works (src/renamed.mjs), so it stays valid here
    propertyNames: { enum: [...Object.keys(RULES), ...Object.keys(RENAMED)].sort() },
    additionalProperties: { enum: ['P0', 'P1', 'P2', 'off'] },
  };
  const paths = { type: 'array', items: { type: 'string' }, description: 'Paths in .tellsweepignore style, relative to the folder this file is in: * within a folder name, ** across folders, a trailing / for a whole folder.' };
  return {
    $schema: 'http://json-schema.org/draft-07/schema#',
    $id: 'https://raw.githubusercontent.com/RunTimeAdmin/tellsweep/main/.tellsweeprc.schema.json',
    title: 'tellsweep settings (.tellsweeprc.json)',
    description: 'Settings shared by local runs, the pre-commit hook and CI. A flag on the command line wins over the file.',
    type: 'object',
    additionalProperties: false,
    properties: {
      $schema: { type: 'string' },
      '//': { description: 'A comment; ignored.' },
      failOn: { enum: ['P0', 'P1', 'P2', 'none'], description: 'Exit 1 on a finding at this level or worse (--fail-on). Default P0.' },
      format: { enum: ['text', 'json', 'github', 'sarif', 'junit', 'markdown'], description: 'Report format (--format). Default text.' },
      maxWarnings: { type: 'integer', minimum: 0, description: 'Also exit 1 when more findings than this sit below failOn (--max-warnings).' },
      baseline: { type: 'string', minLength: 1, description: 'A baseline file from --write-baseline, relative to this file (--baseline).' },
      preset: { enum: Object.keys(PRESETS), description: Object.entries(PRESETS).map(([k, v]) => `${k}: ${v.what}.`).join(' ') + ' Rules outside the preset are off unless "rules" or "overrides" name them (--preset). With no preset, everything runs but the app security rules.' },
      requireReason: { type: 'boolean', description: 'A tellsweep-ok waiver counts only when it says why (--require-reason).' },
      ignore: { ...paths, description: 'Paths to skip. ' + paths.description },
      rules,
      overrides: {
        type: 'array',
        description: 'Rule levels for some paths only. A later override wins over an earlier one, and both win over "rules".',
        items: { type: 'object', additionalProperties: false, required: ['files'], properties: { files: paths, rules } },
      },
    },
  };
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  writeFileSync(SCHEMA_PATH, JSON.stringify(schema(), null, 2) + '\n');
  console.log('wrote .tellsweeprc.schema.json');
}
