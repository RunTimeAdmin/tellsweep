// A Rust `use` or `extern crate` of a crate that no Cargo.toml declares. The first segment of a path is a crate only
// when it isn't the standard library (std, core, alloc, proc_macro, test), a keyword (crate, self, super), the
// package's own crate, a package of the same workspace, or a module the crate declares (mod x anywhere in it, or
// a file or folder of that name): Rust 2018 lets a `use` start at a module in scope, so every module name counts.
// What's left has to be a dependency, a dev- or build-dependency, a target-specific one, or a workspace dependency,
// by its key (a renamed dependency is used under its key, with - read as _). P2: macros and build scripts can bring
// names in that a file can't see. A .rs file with no Cargo.toml above it is not read, and neither is cargo's target/
// folder (build scripts write code there that uses their own crates), nor sample code kept as data in a fixtures,
// testdata, corpus or snapshots folder: an analyser's test inputs and a fuzzer's corpus are .rs files that no crate
// builds, even inside a workspace.
const SAMPLES = /(?:^|\/)(?:fixtures?|__fixtures__|testdata|test-data|corpus|corpora|snapshots)\//i;
const RS = /\.rs$/i;
const CARGO = /(?:^|\/)Cargo\.toml$/;
const BUILTIN = new Set(['std', 'core', 'alloc', 'proc_macro', 'test', 'crate', 'self', 'super']);
const snake = (n) => n.replace(/-/g, '_');
// the names a package may be used under: sha-1 is `sha1` in code, rust-crypto is `crypto`
const forms = (n) => [snake(n), n.replace(/-/g, ''), snake(n.replace(/^rust-|-rs$/g, ''))];

/* Rust code with comments, strings and character literals blanked out (newlines kept), so code inside a string, a
   doc comment or a test fixture isn't read as code. Lifetimes ('a) are left alone. */
function blank(text) {
  let out = '', i = 0;
  const keep = (s) => s.replace(/[^\n]/g, ' ');
  while (i < text.length) {
    const c = text[i], rest = text.slice(i, i + 3);
    if (c === '/' && text[i + 1] === '/') { const e = text.indexOf('\n', i); const end = e < 0 ? text.length : e; out += keep(text.slice(i, end)); i = end; continue; }
    if (c === '/' && text[i + 1] === '*') {
      let depth = 0, j = i;
      while (j < text.length) {
        if (text[j] === '/' && text[j + 1] === '*') { depth++; j += 2; } else if (text[j] === '*' && text[j + 1] === '/') { depth--; j += 2; if (!depth) break; } else j++;
      }
      out += keep(text.slice(i, j)); i = j; continue;
    }
    const raw = /^b?r(#*)"/.exec(text.slice(i, i + 260));
    if (raw && !/[\w]/.test(text[i - 1] || '')) {
      const close = '"' + raw[1], e = text.indexOf(close, i + raw[0].length);
      const end = e < 0 ? text.length : e + close.length; out += keep(text.slice(i, end)); i = end; continue;
    }
    if (c === '"' || (rest.startsWith('b"') && !/[\w]/.test(text[i - 1] || ''))) {
      let j = i + (c === '"' ? 1 : 2);
      while (j < text.length && text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
      out += keep(text.slice(i, j + 1)); i = j + 1; continue;
    }
    if (c === "'") {
      const ch = /^'(?:\\(?:[^u]|u\{[0-9a-fA-F]+\})|[^\\'\n])'/.exec(text.slice(i, i + 12));
      if (ch) { out += keep(ch[0]); i += ch[0].length; continue; }
    }
    out += c; i++;
  }
  return out;
}

/* the names a file brings into scope with use: the last segment of each path, or what it is renamed to */
function inScope(text) {
  const names = new Set();
  for (const m of text.matchAll(/\buse\s+([^;]+);/g)) {
    // use serde::de::{self, Visitor} brings `de` itself into scope
    for (const g of m[1].matchAll(/([a-z_][a-z0-9_]*)::\{[^}]*\bself\b/g)) names.add(g[1]);
    for (const part of m[1].split(/[{},]/)) {
      const seg = part.trim().split(/\s+as\s+/).pop().split('::').pop().trim();
      if (/^[a-z_][a-z0-9_]*$/.test(seg)) names.add(seg);
    }
  }
  return names;
}

const cache = new WeakMap();
/* the crates of the run (folder, own names, declared dependencies) and every module and file name in Rust code */
function crates(ctx) {
  if (cache.has(ctx)) return cache.get(ctx);
  const list = [], local = new Set(), members = new Set();
  for (const f of ctx.files) {
    if (CARGO.test(f.path)) {
      const deps = new Set(), names = new Set();
      let section = '';
      for (const raw of f.text.split('\n')) {
        const line = raw.replace(/#.*$/, '').trim();
        const head = /^\[\[?\s*([^\]]+?)\s*\]\]?$/.exec(line);
        if (head) {
          section = head[1].replace(/\s+/g, '');
          // [dependencies.serde], [target.'cfg(unix)'.dev-dependencies.libc], [workspace.dependencies.x]
          const table = /(?:^|\.)(?:dev-|build-)?dependencies\.("?)([\w-]+)\1$/.exec(section);
          if (table) for (const n of forms(table[2])) deps.add(n);
          continue;
        }
        const key = /^("?)([\w-]+)\1\s*=/.exec(line)?.[2];
        if (!key) continue;
        if (/(?:^|\.)(?:dev-|build-)?dependencies$/.test(section)) for (const n of forms(key)) deps.add(n);
        else if ((section === 'package' || section === 'lib') && key === 'name') {
          const v = /=\s*"([^"]+)"/.exec(line)?.[1];
          if (v) names.add(snake(v));
        }
      }
      for (const n of names) members.add(n);
      list.push({ dir: f.path.replace(/(?:^|\/)Cargo\.toml$/, ''), deps, names });
    } else if (RS.test(f.path)) {
      for (const part of f.path.split('/')) local.add(snake(part.replace(/\.rs$/, '')));
      for (const m of f.text.matchAll(/^\s*(?:pub(?:\([^)]*\))?\s+)?mod\s+(?:r#)?([a-z_][a-z0-9_]*)/gm)) local.add(m[1]);
      // extern crate wgpu_types as wgt; at a crate root puts wgt in scope for the whole crate
      for (const m of f.text.matchAll(/\bextern\s+crate\s+[a-z_][a-z0-9_]*\s+as\s+([a-z_][a-z0-9_]*)\s*;/g)) local.add(m[1]);
    }
  }
  const out = { list, local, members };
  cache.set(ctx, out);
  return out;
}

export default {
  id: 'rust-undeclared-crate',
  severity: 'P2',
  category: 'code',
  since: '0.28.0',
  what: 'A Rust use or extern crate of a crate that no Cargo.toml declares and that is not a module of the project: the build fails, or the crate is a name a model made up.',
  fix: 'Check the crate is real and the one you meant (crates.io shows who publishes it), then add it with cargo add; otherwise remove the line.',
  files: new RegExp(`${RS.source}|${CARGO.source}`, 'i'),
  check(file, ctx = { files: [file] }) {
    if (!RS.test(file.path) || /(?:^|\/)target\//.test(file.path) || SAMPLES.test(file.path)) return []; // cargo's build output, committed by mistake
    const { list, local, members } = crates(ctx);
    const crate = list.filter((c) => !c.dir || file.path.startsWith(c.dir + '/')).sort((a, b) => b.dir.length - a.dir.length)[0];
    if (!crate) return [];
    // a workspace root's [workspace.dependencies] and [dependencies] reach every member
    const declared = (n) => list.some((c) => (c === crate || !c.dir || crate.dir.startsWith(c.dir + '/')) && c.deps.has(n));
    const text = blank(file.text), scope = inScope(text);
    const out = [], seen = new Set();
    for (const m of text.matchAll(/^[ \t]*(?:pub(?:\([^)]*\))?\s+)?(?:use\s+(?:::)?|extern\s+crate\s+)([a-z_][a-z0-9_]*)\b/gm)) {
      const n = m[1];
      if (BUILTIN.has(n) || local.has(n) || scope.has(n) || members.has(n) || crate.names.has(n) || declared(n) || seen.has(n)) continue;
      seen.add(n);
      out.push({ at: m.index + m[0].length - n.length, snippet: `${m[0].trim()}  (${n} is not in any Cargo.toml)` });
    }
    return out;
  },
};
