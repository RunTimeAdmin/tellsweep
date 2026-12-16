// A Go import of a module that no go.mod requires. Go is the easy case: a path whose first element has no dot
// ("fmt", "net/http") is the standard library, and every other import must sit under the module's own path, another
// module of the same repository (a go.work workspace), or a module the go.mod requires or replaces. So a miss here
// is either a build that fails or a module a model made up, and both are worth a look before anyone runs go get on
// it. Files under testdata/ and vendor/ are skipped (the go tool skips them too), so are files built only with
// `//go:build ignore`, and a .go file with no go.mod above it (a GOPATH-era project) is not read. A path with a
// template in it ("{{ .PkgName }}/cmd", in a generator's skeletons) is skipped.
const GO = /\.go$/i;
const GO_MOD = /(?:^|\/)go\.mod$/;
const SKIP = /(?:^|\/)(?:testdata|vendor)\//;

const cache = new WeakMap();
/* every go.mod of the run: its folder, its own module path, and what it requires or replaces */
function modules(ctx) {
  if (cache.has(ctx)) return cache.get(ctx);
  const mods = [];
  for (const f of ctx.files) {
    if (!GO_MOD.test(f.path)) continue;
    const text = f.text.replace(/\/\/.*$/gm, '');
    const path = /^\s*module\s+"?([^\s"]+)"?/m.exec(text)?.[1];
    const needs = new Set();
    // require x v1 / require ( x v1 ... ), and both sides' left of replace x => y
    for (const block of text.matchAll(/^\s*(require|replace)\s*\(([\s\S]*?)^\s*\)/gm)) {
      for (const line of block[2].split('\n')) { const n = line.trim().split(/\s+/)[0]; if (n) needs.add(n.replace(/"/g, '')); }
    }
    for (const m of text.matchAll(/^\s*(?:require|replace)\s+(?!\()"?([^\s"]+)"?/gm)) needs.add(m[1]);
    mods.push({ dir: f.path.replace(/(?:^|\/)go\.mod$/, ''), path, needs });
  }
  const out = { mods, own: mods.map((m) => m.path).filter(Boolean) };
  cache.set(ctx, out);
  return out;
}

const under = (imp, mod) => imp === mod || imp.startsWith(mod + '/');

/* the import paths of a Go file, with where each one starts */
function imports(text) {
  const out = [];
  const head = text.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, ' ')).replace(/\/\/.*$/gm, (c) => ' '.repeat(c.length));
  for (const m of head.matchAll(/^import\s*\(([\s\S]*?)^\)/gm)) {
    const start = m.index + m[0].indexOf('(') + 1;
    for (const s of m[1].matchAll(/(?:^|\n)\s*(?:[\w.]+\s+)?"([^"\n]+)"/g)) out.push({ at: start + s.index + s[0].indexOf('"'), path: s[1] });
  }
  for (const m of head.matchAll(/^import\s+(?:[\w.]+\s+)?"([^"\n]+)"/gm)) out.push({ at: m.index, path: m[1] });
  return out;
}

export default {
  id: 'go-undeclared-import',
  severity: 'P1',
  category: 'code',
  since: '0.28.0',
  what: 'A Go import of a module that the go.mod neither requires nor replaces, and that is not part of the repository: the build fails, or the module is a name a model made up.',
  fix: 'Check the module is real and the one you meant (pkg.go.dev shows who publishes it), then run go get for it so go.mod and go.sum record the version; otherwise remove the import.',
  files: new RegExp(`${GO.source}|${GO_MOD.source}`, 'i'),
  check(file, ctx = { files: [file] }) {
    if (!GO.test(file.path) || SKIP.test(file.path) || /^\/\/go:build\s+ignore\b|^\/\/\s*\+build\s+ignore\b/m.test(file.text)) return [];
    const { mods, own } = modules(ctx);
    // the go.mod closest above the file
    const mod = mods.filter((m) => !m.dir || file.path.startsWith(m.dir + '/')).sort((a, b) => b.dir.length - a.dir.length)[0];
    if (!mod) return [];
    const out = [];
    for (const { at, path } of imports(file.text)) {
      if (path === 'C' || !path.split('/')[0].includes('.')) continue; // the standard library and cgo
      if (/[{}\s]/.test(path)) continue; // a code generator's template: import "{{ .PkgName }}/cmd"
      if (own.some((m) => under(path, m)) || [...mod.needs].some((m) => under(path, m))) continue;
      out.push({ at, snippet: `import "${path}"  (no go.mod requires it)` });
    }
    return out;
  },
};
