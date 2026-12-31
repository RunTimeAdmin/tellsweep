// An import of a package the project never declares. Models invent plausible package names, and people register
// those names to catch whoever installs them, so a phantom import is a broken build and a supply-chain risk at once.
// Offline and conservative: only top-level imports are read (an import inside a function or a try block is often
// optional on purpose), a project with no manifest is skipped (in a repository of several projects, a folder with
// no package.json of its own or above it), and anything that could be local passes. Files under a
// templates/ folder are skipped: a generator's templates import what the project it creates will install, and so is
// code inside a template literal. So are files under fixtures/.
import { builtinModules } from 'node:module';
import { project, NPM_MANIFEST, TS_CONFIG, DENO_MAP } from '../manifests.mjs';

const JS = /\.(?:[cm]?[jt]sx?|vue|svelte|astro)$/i;
// a fixture is input for a test, such as a component written to fail a lint (gstack's design-lint fixtures import
// next/link and class-variance-authority, which gstack never installs); it imports what the test needs it to
const SAMPLES = /(?:^|\/)(?:fixtures?|__fixtures__|testdata|test-data)\//i;

// Docusaurus (@theme/, @site/, @generated/), VuePress (@temp/), Qwik (@qwik-city-plan, @qwik-client-manifest) and k6 (k6/http) provide
// these at build or run time; they are never in a package.json.
const VIRTUAL = /^(?:@theme(?:-original|-init)?\/|@site\/|@generated\/|@temp\/|@qwik-city-|@qwik-client-manifest$|k6(?:\/|$))/;

// Names a declared package answers for, so no package.json needs them. Docusaurus resolves its client API
// (@docusaurus/Link, @docusaurus/useBaseUrl) itself: the list is src/client/exports in @docusaurus/core 3.10. Its preset
// brings the plugins and themes, and Docusaurus's own starter imports their types without declaring them. Next.js
// handles server-only and client-only itself, and @jest/globals is part of jest.
const DOCUSAURUS_API = /^@docusaurus\/(?:BrowserOnly|ComponentCreator|constants|ErrorBoundary|ExecutionEnvironment|Head|Interpolate|isInternalUrl|Link|Noop|renderRoutes|router|Translate|use(?:BaseUrl|BrokenLinks|DocusaurusContext|GlobalData|IsBrowser|IsomorphicLayoutEffect|RouteContext))$/;
const suppliedBy = (npm, s) => (DOCUSAURUS_API.test(s) && [...npm].some((d) => d.startsWith('@docusaurus/')))
  || (npm.has('@docusaurus/preset-classic') && /^@docusaurus\/(?:plugin|theme)-/.test(s))
  || (npm.has('next') && /^(?:server|client)-only$/.test(s))
  || (npm.has('jest') && s === '@jest/globals');
// Browserify's output: many modules in one file, each with its own require() calls and a map of what they resolve to
const BUNDLE = /^\},\{(?:"[^"\n]+":(?:\d+|undefined),?)*\}\],(?:\d+|"[^"\n]+"):\[function\(require,module,exports\)/m;

const pkgOf = (spec) => (spec.startsWith('@') ? spec.split('/').slice(0, 2).join('/') : spec.split('/')[0]);
const NODE = new Set([...builtinModules, ...builtinModules.map((m) => m.split('/')[0]), 'bun', 'electron']);

/* the text with the inside of every template literal blanked (newlines kept), so code a file builds as a string,
   such as a generator writing `import "forge-std/Test.sol";` into a Solidity test, isn't read as its own import.
   A block comment that opens a line is blanked too: commented-out code keeps its imports at the start of a line.
   Quotes and comments are followed so a backtick inside them doesn't open a template; an unclosed one blanks to the
   end, which can only hide imports, never invent them. */
function blankTemplates(text) {
  let out = '', i = 0;
  while (i < text.length) {
    const c = text[i];
    if (c === '/' && text[i + 1] === '/') { const e = text.indexOf('\n', i); const end = e < 0 ? text.length : e; out += text.slice(i, end); i = end; continue; }
    if (c === '/' && text[i + 1] === '*') { const e = text.indexOf('*/', i + 2), end = e < 0 ? text.length : e + 2, body = text.slice(i, end); out += e >= 0 && /(?:^|\n)[ \t]*$/.test(text.slice(Math.max(0, i - 200), i)) ? body.replace(/[^\n]/g, ' ') : body; i = end; continue; }
    if (c === "'" || c === '"') {
      let j = i + 1;
      while (j < text.length && text[j] !== c && text[j] !== '\n') j += text[j] === '\\' ? 2 : 1;
      out += text.slice(i, j + 1); i = j + 1; continue;
    }
    if (c === '`') {
      let j = i + 1, depth = 0;
      while (j < text.length) {
        if (text[j] === '\\') { j += 2; continue; }
        if (!depth && text[j] === '`') break;
        if (text[j] === '$' && text[j + 1] === '{') { depth++; j += 2; continue; }
        if (depth && text[j] === '}') depth--;
        j++;
      }
      out += '`' + text.slice(i + 1, j).replace(/[^\n]/g, ' ') + (j < text.length ? '`' : ''); i = j + 1; continue;
    }
    out += c; i++;
  }
  return out;
}

function jsImports(raw) {
  const text = blankTemplates(raw);
  const out = [];
  const add = (m, spec) => out.push({ at: m.index, spec, snippet: m[0].replace(/\s+/g, ' ').slice(0, 90) });
  for (const m of text.matchAll(/^(?:import|export)\b[^;'"`]*?\bfrom\s*(['"])([^'"\n]+)\1/gm)) add(m, m[2]);
  for (const m of text.matchAll(/^import\s*(['"])([^'"\n]+)\1/gm)) add(m, m[2]);
  for (const m of text.matchAll(/^(?:const|let|var)\s[^=\n]+=\s*require\(\s*(['"])([^'"\n]+)\1\s*\)/gm)) add(m, m[2]);
  return out;
}

function jsPhantom(file, p) {
  if (!p.hasNpm) return [];
  // in a repository of several projects, one whose folder has no package.json of its own (or above it) is as
  // unknown as a repository with none: its manifest may be generated or kept elsewhere
  if (![...p.npmDirs].some((d) => !d || file.path.startsWith(d + '/'))) return [];
  if (BUNDLE.test(file.text)) return [];
  const out = [];
  for (const imp of jsImports(file.text)) {
    const s = imp.spec;
    if (/^[./]|:|^[@~#$]\/|^[~#$]/.test(s)) continue; // relative, node:, virtual:, and the usual path aliases
    if (VIRTUAL.test(s)) continue; // modules a framework or runtime makes up at build time
    if (suppliedBy(p.npm, s)) continue;
    if (p.aliases.some((a) => a && s.startsWith(a))) continue;
    const pkg = pkgOf(s);
    if (NODE.has(pkg) || NODE.has(s) || p.npm.has(pkg) || p.npm.has(`@types/${pkg.replace(/^@/, '').replace('/', '__')}`)) continue;
    if (p.ambient.has(s) || p.ambient.has(pkg)) continue; // declared by hand in a .d.ts: the host provides it
    if (!pkg.startsWith('@') && p.local.has(pkg)) continue; // a folder or file of the project, reached through baseUrl
    // a name only pinned in overrides is installed today, but through another package: declare it to keep it
    const why = p.npmPinned && p.npmPinned.has(pkg) ? 'is only pinned in overrides, not declared as a dependency' : 'is not in any package.json';
    out.push({ at: imp.at, snippet: `${imp.snippet}  (${pkg} ${why})` });
  }
  return out;
}

export default {
  id: 'phantom-import',
  severity: 'P1',
  category: 'code',
  since: '0.1.0',
  what: 'A JavaScript or TypeScript import of a package that no package.json declares, often a name a model made up.',
  fix: 'Check the package is real and is the one you meant, then declare it; otherwise remove the import. Never install an unfamiliar name without checking who publishes it.',
  files: new RegExp(`${JS.source}|${NPM_MANIFEST.source}|${TS_CONFIG.source}|${DENO_MAP.source}`, 'i'),
  check(file, ctx) {
    return JS.test(file.path) && !/(?:^|\/)templates\//.test(file.path) && !SAMPLES.test(file.path) ? jsPhantom(file, project(ctx)) : [];
  },
};
