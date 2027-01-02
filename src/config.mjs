// .tellsweeprc.json: settings a team shares between local runs and CI. A flag on the command line wins over the
// file. tellsweep looks for the file in the folder it runs from, then the folders above it up to the top of the git
// checkout; --config <file> names another, --no-config skips it.
//
//   {
//     "failOn": "P1",                         P0, P1, P2 or none
//     "format": "text",                       text, json, github, sarif, junit, markdown or fix-prompt
//     "maxWarnings": 20,
//     "baseline": ".tellsweep-baseline.json",
//     "requireReason": true,
//     "preset": "agent",                      run only one part of tellsweep: agent, site, launch, security or compliance (src/presets.mjs)
//     "ignore": ["fixtures/**", "**/*.snap"], paths to skip, like .tellsweepignore
//     "rules": { "emdash-prose": "off", "title-case-heading": "P2" },
//     "overrides": [{ "files": ["docs/**"], "rules": { "bold-label-list": "off" } }]
//   }
//
// Paths are relative to the folder the file is in. A later override wins over an earlier one, and both win over
// "rules". Anything the file gets wrong (a misspelt key or rule, a bad level) stops the run with a message, so a
// typo never quietly turns a check off.

import { PRESETS } from './presets.mjs';
import { currentId, formerIds } from './renamed.mjs';

/* paths in .tellsweepignore's style: # starts a comment; * matches within a folder name, ** across folders, and a
   trailing / or a plain folder name skips everything under it. Matched without regular expressions: a pattern read
   from a repository (.tellsweepignore, .tellsweeprc.json, .gitignore) (a dozen "**" segments in a row, or "*a" repeated)
   would make a backtracking regex take minutes. globMatch() walks the pattern and the path together, so a check
   costs at most (pattern length x path length) steps. */
function globTokens(line) {
  const body = line.replace(/^\.?\//, '').replace(/\/$/, ''), out = [];
  for (let i = 0; i < body.length; i++) {
    const c = body[i];
    if (c === '*' && body[i + 1] === '*') { i++; if (body[i + 1] === '/') i++; if (out.at(-1) !== '**') out.push('**'); }
    else if (c === '*') { if (out.at(-1) !== '*' && out.at(-1) !== '**') out.push('*'); }
    else if (c === '?') out.push('?');
    else out.push({ c });
  }
  return out;
}
/* whether the tokens match the whole path, or the path up to one of its slashes (a folder and everything under it) */
export function globMatch(tokens, path) {
  const n = tokens.length;
  let on = new Uint8Array(n + 1);
  const close = (set) => { for (let i = 0; i < n; i++) if (set[i] && (tokens[i] === '*' || tokens[i] === '**')) set[i + 1] = 1; return set; };
  close((on[0] = 1, on));
  for (let k = 0; ; k++) {
    if (on[n] && (k === path.length || path[k] === '/')) return true;
    if (k === path.length) return false;
    const ch = path[k], next = new Uint8Array(n + 1);
    let any = false;
    for (let i = 0; i < n; i++) {
      if (!on[i]) continue;
      const t = tokens[i];
      if (t === '**' || (t === '*' && ch !== '/')) { next[i] = 1; any = true; }
      else if ((t === '?' && ch !== '/') || (typeof t === 'object' && t.c === ch)) { next[i + 1] = 1; any = true; }
    }
    if (!any) return false;
    on = close(next);
  }
}
export function ignoreMatcher(text) {
  const lines = Array.isArray(text) ? text : text.split(/\r?\n/);
  const pats = lines.map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map(globTokens).filter((t) => t.length);
  return (rel) => pats.some((t) => globMatch(t, rel));
}

// every --format, in the order the help lists them
export const FORMATS = ['text', 'json', 'github', 'sarif', 'junit', 'markdown', 'fix-prompt'];
const LEVELS = ['P0', 'P1', 'P2', 'off'];
const KEYS = {
  failOn: (v) => ['P0', 'P1', 'P2', 'none'].includes(v) || 'is P0, P1, P2 or none',
  format: (v) => FORMATS.includes(v) || `is ${FORMATS.slice(0, -1).join(', ')} or ${FORMATS.at(-1)}`,
  maxWarnings: (v) => (Number.isInteger(v) && v >= 0) || 'is a whole number, 0 or more',
  baseline: (v) => (typeof v === 'string' && v !== '') || 'is a file name',
  requireReason: (v) => typeof v === 'boolean' || 'is true or false',
  ignore: (v) => (Array.isArray(v) && v.every((x) => typeof x === 'string')) || 'is a list of paths',
  preset: (v) => Object.hasOwn(PRESETS, v) || `is ${Object.keys(PRESETS).join(' or ')}`,
  rules: () => true,
  overrides: (v) => Array.isArray(v) || 'is a list of { "files": [...], "rules": {...} }',
};

/* the problems with a parsed config, as sentences; empty when it is fine. known: rule id => whether it exists */
export function configProblems(c, known) {
  if (!c || typeof c !== 'object' || Array.isArray(c)) return ['it should hold one JSON object'];
  const p = [];
  const checkRules = (rules, where) => {
    if (!rules || typeof rules !== 'object' || Array.isArray(rules)) { p.push(`${where} should map rule names to P0, P1, P2 or "off"`); return; }
    for (const [id, level] of Object.entries(rules)) {
      if (!known(currentId(id))) p.push(`${where} names "${id}", which isn't a rule (tellsweep --list-rules shows them)`);
      else if (!LEVELS.includes(level)) p.push(`${where}: "${id}" should be P0, P1, P2 or "off", not ${JSON.stringify(level)}`);
    }
  };
  for (const [k, v] of Object.entries(c)) {
    if (k === '$schema' || k === '//') continue;
    if (!Object.hasOwn(KEYS, k)) { p.push(`"${k}" isn't a setting (${Object.keys(KEYS).join(', ')})`); continue; }
    const ok = KEYS[k](v);
    if (ok !== true) p.push(`"${k}" ${ok}`);
  }
  if (c.rules !== undefined) checkRules(c.rules, '"rules"');
  if (Array.isArray(c.overrides)) c.overrides.forEach((o, i) => {
    const where = `"overrides" ${i + 1}`;
    if (!o || typeof o !== 'object' || !Array.isArray(o.files) || !o.files.every((x) => typeof x === 'string')) { p.push(`${where} needs "files": a list of paths`); return; }
    for (const k of Object.keys(o)) if (k !== 'files' && k !== 'rules') p.push(`${where}: "${k}" isn't a setting there (files, rules)`);
    checkRules(o.rules, `${where} "rules"`);
  });
  return p;
}

/* (rule id, path relative to the config's folder) => the level it runs at there: P0, P1, P2, or off; undefined
   when the config doesn't change it */
export function levelFor(c) {
  const overrides = (c.overrides || []).map((o) => ({ match: ignoreMatcher(o.files), rules: o.rules }));
  return (id, rel) => {
    // a rule written under an old id (src/renamed.mjs) counts as the rule; the id it has now wins if both are there
    const at = (set) => { if (!set) return undefined; if (Object.hasOwn(set, id)) return set[id]; const old = formerIds(id).find((k) => Object.hasOwn(set, k)); return old === undefined ? undefined : set[old]; };
    let level = at(c.rules);
    for (const o of overrides) if (rel != null && o.match(rel)) level = at(o.rules) ?? level;
    return level;
  };
}
