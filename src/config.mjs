// .tellsweeprc.json: settings a team shares between local runs and CI. A flag on the command line wins over the
// file. tellsweep looks for the file in the folder it runs from, then the folders above it up to the top of the git
// checkout; --config <file> names another, --no-config skips it.
//
//   {
//     "failOn": "P1",                         P0, P1, P2 or none
//     "format": "text",                       text, json, github, sarif, junit or markdown
//     "maxWarnings": 20,
//     "baseline": ".tellsweep-baseline.json",
//     "requireReason": true,
//     "preset": "agent",                      run only one part of tellsweep: agent, site, launch or security (src/presets.mjs)
//     "ignore": ["fixtures/**", "**/*.snap"], paths to skip, like .tellsweepignore
//     "rules": { "emdash-prose": "off", "title-case-heading": "P2" },
//     "overrides": [{ "files": ["docs/**"], "rules": { "bold-label-list": "off" } }]
//   }
//
// Paths are relative to the folder the file is in. A later override wins over an earlier one, and both win over
// "rules". Anything the file gets wrong (a misspelt key or rule, a bad level) stops the run with a message, so a
// typo never quietly turns a check off.

import { PRESETS } from './presets.mjs';

/* paths in .tellsweepignore's style: # starts a comment; * matches within a folder name, ** across folders, and a
   trailing / or a plain folder name skips everything under it */
export function ignoreMatcher(text) {
  const lines = Array.isArray(text) ? text : text.split(/\r?\n/);
  const res = lines.map((l) => l.trim()).filter((l) => l && !l.startsWith('#')).map((l) => {
    const body = l.replace(/^\.?\//, '').replace(/\/$/, '').replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*\*\/?/g, '\0').replace(/\*/g, '[^/]*').replace(/\?/g, '[^/]').replace(/\0/g, '.*');
    return new RegExp(`^${body}(?:/|$)`);
  });
  return (rel) => res.some((re) => re.test(rel));
}

const LEVELS = ['P0', 'P1', 'P2', 'off'];
const KEYS = {
  failOn: (v) => ['P0', 'P1', 'P2', 'none'].includes(v) || 'is P0, P1, P2 or none',
  format: (v) => ['text', 'json', 'github', 'sarif', 'junit', 'markdown'].includes(v) || 'is text, json, github, sarif, junit or markdown',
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
      if (!known(id)) p.push(`${where} names "${id}", which isn't a rule (tellsweep --list-rules shows them)`);
      else if (!LEVELS.includes(level)) p.push(`${where}: "${id}" should be P0, P1, P2 or "off", not ${JSON.stringify(level)}`);
    }
  };
  for (const [k, v] of Object.entries(c)) {
    if (k === '$schema' || k === '//') continue;
    if (!KEYS[k]) { p.push(`"${k}" isn't a setting (${Object.keys(KEYS).join(', ')})`); continue; }
    const ok = KEYS[k](v);
    if (ok !== true) p.push(`"${k}" ${ok}`);
  }
  if (c.rules !== undefined) checkRules(c.rules, '"rules"');
  if (Array.isArray(c.overrides)) c.overrides.forEach((o, i) => {
    const where = `"overrides" ${i + 1}`;
    if (!o || typeof o !== 'object' || !Array.isArray(o.files) || !o.files.every((x) => typeof x === 'string')) p.push(`${where} needs "files": a list of paths`);
    else checkRules(o.rules, `${where} "rules"`);
  });
  return p;
}

/* (rule id, path relative to the config's folder) => the level it runs at there: P0, P1, P2, or off; undefined
   when the config doesn't change it */
export function levelFor(c) {
  const overrides = (c.overrides || []).map((o) => ({ match: ignoreMatcher(o.files), rules: o.rules }));
  return (id, rel) => {
    let level = c.rules?.[id];
    for (const o of overrides) if (rel != null && o.match(rel) && o.rules[id]) level = o.rules[id];
    return level;
  };
}
