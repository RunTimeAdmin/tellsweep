// A limit on how long one file can hold up a scan. Most rules are regular expressions, and a file made for it can keep
// one busy for hours: the time grows with the square of the file's length, or faster. Those are rewritten when they
// turn up, but the rules hold more than a thousand patterns and --rules adds others, so every rule also runs against a
// clock. node:vm can stop code that is running, a regular expression in the middle of a match included. A scan that is
// stopped ends with exit code 2 (couldn't check): a file must not get past the check by being slow.
import { Script } from 'node:vm';

export const FILE_LIMIT = 10_000; // milliseconds one rule gets for one file
const SLOT = Symbol.for('tellsweep.within');
const run = new Script('globalThis[Symbol.for("tellsweep.within")]()');

/* whether this error is the clock running out */
const ranOut = (e) => e?.code === 'ERR_SCRIPT_EXECUTION_TIMEOUT';
export function tooSlow(what, path, ms) {
  const e = new Error(`${what} did not finish${path ? ` ${path}` : ''} in ${+(ms / 1000).toFixed(1)} seconds`);
  return Object.assign(e, { code: 'TELLSWEEP_TOO_SLOW', file: path ?? null });
}

/* fn(), stopped with a tooSlow error after ms */
export function within(ms, what, path, fn) {
  try { return timed(ms, fn); } catch (e) { throw ranOut(e) ? tooSlow(what, path, ms) : e; }
}
function timed(ms, fn) {
  const outer = globalThis[SLOT];
  let value;
  globalThis[SLOT] = () => { value = fn(); };
  try { run.runInThisContext({ timeout: Math.ceil(ms) }); } finally { globalThis[SLOT] = outer; }
  return value;
}

/* each file through fn, as a list of what it returned; every file gets the limit to itself. One clock covers many files,
   since starting one for each would cost more than the rules do: when it runs out, the file being read is at fault only
   if it had at least half the limit, and otherwise starts again on a new clock */
export function eachWithin(ms, what, files, fn) {
  const out = [];
  let i = 0, began = 0;
  while (i < files.length) try {
    timed(ms, () => { while (i < files.length) { began = performance.now(); out[i] = fn(files[i]); i++; } });
  } catch (e) {
    if (!ranOut(e)) throw e;
    if (performance.now() - began >= ms / 2) throw tooSlow(what, files[i].path, ms);
  }
  return out;
}
