#!/usr/bin/env node
// The before-and-after sample set: for each tell, a small "before" that an AI tool could plausibly leave behind and
// an "after" a person would ship. Checks that tellsweep catches every "before", reports nothing on any "after",
// and, where --fix applies, that --fix turns "before" into exactly "after".
//
//   node bench/samples.mjs          a Markdown table of the results; exit 1 if any sample fails
//
// Add a sample: bench/samples/<name>/before/... and after/..., plus an entry in bench/samples/manifest.json.
// No key-shaped secrets live here: secret-in-code is exercised in test/rules.test.mjs with keys built at run time.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { lint, fixFiles } from '../src/engine.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), 'samples');

function readTree(dir) {
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      else out.push({ path: relative(dir, p).split('\\').join('/'), text: readFileSync(p, 'utf8') });
    }
  };
  walk(dir);
  return out.sort((a, b) => a.path.localeCompare(b.path));
}

export function runSamples() {
  const manifest = JSON.parse(readFileSync(join(ROOT, 'manifest.json'), 'utf8'));
  return Object.entries(manifest).map(([name, { expect, fix, note }]) => {
    const before = readTree(join(ROOT, name, 'before')), after = readTree(join(ROOT, name, 'after'));
    const found = new Set(lint(before).map((f) => f.id));
    const missed = expect.filter((id) => !found.has(id));
    const leftover = lint(after).map((f) => `${f.id} ${f.file}:${f.line ?? ''}`);
    let fixOk = null;
    if (fix === true) {
      const fixed = new Map(fixFiles(before).map((f) => [f.path, f.text]));
      const result = before.map((f) => ({ path: f.path, text: fixed.get(f.path) ?? f.text }));
      fixOk = JSON.stringify(result) === JSON.stringify(after);
    }
    const ok = !missed.length && !leftover.length && fixOk !== false;
    return { name, expect, fix, note, found: [...found], missed, leftover, fixOk, ok };
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const results = runSamples();
  const fixCell = (r) => (r.fix === true ? (r.fixOk ? 'yes, exact' : 'MISMATCH') : r.fix === 'untrack' ? 'untracks the file' : 'no (a person decides)');
  console.log('| Sample | Caught | After is clean | --fix |\n|---|---|---|---|');
  for (const r of results) {
    console.log(`| \`${r.name}\` | ${r.missed.length ? 'MISSED ' + r.missed.join(', ') : r.expect.map((id) => `\`${id}\``).join(', ')} | ${r.leftover.length ? 'NO: ' + r.leftover.join('; ') : 'yes'} | ${fixCell(r)} |`);
  }
  const bad = results.filter((r) => !r.ok);
  console.log(`\n${results.length - bad.length} of ${results.length} samples pass.`);
  process.exitCode = bad.length ? 1 : 0;
}
