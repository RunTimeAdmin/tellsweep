// A Python import of a package that no requirements file, pyproject, setup.py, setup.cfg or Pipfile declares.
// Weaker than the JavaScript rule: Python projects often import optional backends (psycopg2 in Django) or packages
// that arrive through another dependency (markupsafe through Jinja2), so this is P2 and each package is reported
// once a run. Test files are skipped. Only top-level imports are read; a project with no manifest is skipped.
import PY_STDLIB from '../py-stdlib.mjs';
import { project, norm, PY_MANIFEST } from '../manifests.mjs';

const PY = /\.pyi?$/i;
const ALWAYS = new Set(['setuptools', 'pkg_resources', 'pip', 'wheel', '__future__', '__main__', 'builtins',
  'bpy', 'bmesh', 'mathutils']); // the last three come with Blender's own Python
const TESTS = /(?:^|\/)(?:tests?|testing|__tests__)\/|(?:^|\/)(?:test_[^/]+|[^/]+_test|conftest)\.py$/;
function pyPhantom(file, p, seen) {
  if (!p.hasPy || TESTS.test(file.path)) return [];
  const out = [];
  for (const m of file.text.matchAll(/^(?:import\s+([\w.]+(?:\s*,\s*[\w.]+)*)|from\s+([\w.]+)\s+import\b)/gm)) {
    const mods = m[1] ? m[1].split(',').map((x) => x.trim().split(/\s+/)[0]) : [m[2]];
    for (const mod of mods) {
      const top = mod.split('.')[0];
      if (!top || PY_STDLIB.has(top) || ALWAYS.has(top) || p.local.has(top) || p.py.has(norm(top)) || seen.has(top)) continue;
      seen.add(top);
      out.push({ at: m.index, snippet: `${m[0].trim()}  (${top} is not declared; it may be optional or come with another package)` });
    }
  }
  return out;
}

const reported = new WeakMap();

export default {
  id: 'py-undeclared-import',
  severity: 'P2',
  category: 'code',
  since: '0.1.0',
  what: 'A Python import of a package no requirements file or pyproject declares (reported once a run). It may be a name a model made up, an optional backend, or a package that arrives through another one.',
  fix: 'Check the package is real and the one you meant; declare it if the code needs it. Never install an unfamiliar name without checking who publishes it.',
  files: new RegExp(`${PY.source}|${PY_MANIFEST.source}`, 'i'),
  check(file, ctx) {
    if (!PY.test(file.path)) return [];
    if (!reported.has(ctx)) reported.set(ctx, new Set());
    return pyPhantom(file, project(ctx), reported.get(ctx));
  },
};
