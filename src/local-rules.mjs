// --rules <folder>: a team's own rules, kept in their repository instead of a fork of tellsweep. Each .mjs file in the
// folder is one rule, written the same way as the ones in src/rules/ (see CONTRIBUTING.md). A rule file is code and
// runs with tellsweep's permissions, like a test, so tellsweep loads one only when the command line names its folder:
// never because a config file or a scanned repository asks.
import { readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { ruleProblems } from './engine.mjs';

/* the rules in the given folders, or { problems } saying what is wrong with them; known is the set of built-in ids */
export async function loadLocalRules(dirs, known) {
  const rules = [], problems = [];
  for (const dir of dirs) {
    const abs = resolve(dir);
    let names;
    try { if (!statSync(abs).isDirectory()) throw new Error('not a folder'); names = readdirSync(abs).filter((n) => n.endsWith('.mjs')).sort(); }
    catch (e) { problems.push(`${dir}: ${e.code === 'ENOENT' ? 'no such folder' : e.message}`); continue; }
    if (!names.length) problems.push(`${dir}: no .mjs rule files in it`);
    for (const name of names) {
      const where = join(dir, name);
      let rule;
      try { rule = (await import(pathToFileURL(join(abs, name)).href)).default; } catch (e) { problems.push(`${where}: ${e.message}`); continue; }
      // a team's rule needs no category or release; it is listed as one of yours
      if (rule && typeof rule === 'object') rule = { category: 'local', since: 'local', ...rule };
      const p = ruleProblems(rule, { local: true });
      if (rule?.id && (known.has(rule.id) || rules.some((r) => r.id === rule.id))) p.push(`id "${rule.id}" is already taken; pick another`);
      if (p.length) problems.push(...p.map((x) => `${where}: ${x}`));
      else rules.push(rule);
    }
  }
  return problems.length ? { problems } : { rules };
}
