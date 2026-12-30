// What a project declares: the packages in its package.json files, tsconfig path aliases, its Python
// requirements, and the names of its own files and folders. Shared by phantom-import and py-undeclared-import.

export const NPM_MANIFEST = /(?:^|\/)package\.json$/;
export const TS_CONFIG = /(?:^|\/)[jt]sconfig(?:\.[\w-]+)?\.json$/;
// Deno's import map, which Supabase functions keep next to a project's package.json
export const DENO_MAP = /(?:^|\/)(?:deno\.jsonc?|import_map\.json)$/;
export const PY_MANIFEST = /(?:^|\/)(?:requirements[\w.-]*\.(?:txt|in)|requirements\/[\w.-]+\.(?:txt|in)|pyproject\.toml|setup\.py|setup\.cfg|Pipfile)$/;

// distributions whose import name differs from the name in requirements
const PY_ALIASES = {
  pyyaml: ['yaml'], beautifulsoup4: ['bs4'], pillow: ['PIL'], scikit_learn: ['sklearn'], scikit_image: ['skimage'],
  opencv_python: ['cv2'], opencv_python_headless: ['cv2'], opencv_contrib_python: ['cv2'], python_dateutil: ['dateutil'],
  protobuf: ['google'], attrs: ['attr', 'attrs'], pyjwt: ['jwt'], python_dotenv: ['dotenv'], mysqlclient: ['MySQLdb'],
  psycopg2_binary: ['psycopg2'], psycopg_binary: ['psycopg'], pyopenssl: ['OpenSSL'], pycryptodome: ['Crypto'],
  pycryptodomex: ['Cryptodome'], python_multipart: ['multipart'], grpcio: ['grpc'], pyserial: ['serial'], pyzmq: ['zmq'],
  setuptools: ['setuptools', 'pkg_resources'], djangorestframework: ['rest_framework'], django_cors_headers: ['corsheaders'],
  django_filter: ['django_filters'], python_magic: ['magic'], pywin32: ['win32api', 'win32con', 'pywintypes', 'win32com'],
  ruamel_yaml: ['ruamel'], faiss_cpu: ['faiss'], faiss_gpu: ['faiss'], typing_extensions: ['typing_extensions'],
  google_api_python_client: ['googleapiclient'], msgpack_python: ['msgpack'], pymupdf: ['fitz'], python_docx: ['docx'],
  python_pptx: ['pptx'], markdown: ['markdown'], tensorflow_gpu: ['tensorflow'], discord_py: ['discord'], websocket_client: ['websocket'],
  openai_agents: ['agents'], mem0ai: ['mem0'], jpype1: ['jpype'], odfpy: ['odf'], newspaper3k: ['newspaper'],
  newspaper4k: ['newspaper'], pybloomfilter3: ['pybloomfilter'], pybloomfiltermmap3: ['pybloomfilter'],
  // the packages these frameworks are built on, which their own docs import from without another install
  flask: ['werkzeug', 'jinja2', 'click'], fastapi: ['starlette', 'pydantic'], mcp: ['starlette', 'pydantic'], fastmcp: ['starlette', 'pydantic'],
};

export const norm = (n) => n.toLowerCase().replace(/[-.]+/g, '_');

/* what the whole run declares, worked out once per run */
const cache = new WeakMap();
export function project(ctx) {
  if (cache.has(ctx)) return cache.get(ctx);
  const npm = new Set(), npmPinned = new Set(), py = new Set(), local = new Set(), ambient = new Set(), aliases = [], npmDirs = new Set(), npmIn = new Map();
  let hasNpm = false, hasPy = false;
  for (const f of ctx.files) {
    for (const part of f.path.split('/')) local.add(part.replace(/\.[^.]+$/, ''));
    if (/\.d\.[cm]?ts$/.test(f.path)) {
      // `declare module 'x' { ... }` in a declaration file: a module the host provides at run time (an editor's or
      // an agent's plugin API), typed by hand because no package ships it. The bodiless `declare module 'x';` only
      // silences the types of a package that still has to be installed, so it doesn't count.
      for (const m of f.text.matchAll(/^\s*declare\s+module\s+(['"])([^'"*\n]+)\1\s*\{/gm)) ambient.add(m[2]);
    }
    if (NPM_MANIFEST.test(f.path)) {
      hasNpm = true;
      const dir = f.path.replace(/(?:^|\/)package\.json$/, ''), own = new Set();
      npmDirs.add(dir);
      npmIn.set(dir, own);
      try {
        const j = JSON.parse(f.text);
        if (j.name) npm.add(j.name);
        for (const k of ['dependencies', 'devDependencies', 'peerDependencies', 'optionalDependencies']) for (const d of Object.keys(j[k] || {})) { npm.add(d); own.add(d); }
        for (const d of Object.keys(j.imports || {})) aliases.push(d.replace(/\*.*$/, ''));
        // overrides (npm), resolutions (Yarn) and pnpm.overrides pin a version of something else's dependency: a
        // name there is installed, but only because another package needs it
        for (const o of [j.overrides, j.resolutions, j.pnpm && j.pnpm.overrides]) for (const d of Object.keys(o || {})) npmPinned.add(d.replace(/^(@?[^@/]+(?:\/[^@/]+)?).*$/, '$1'));
      } catch {
        // One that doesn't parse, such as one committed with merge conflict markers in it, still names its packages: every
        // "name": "value" pair counts. Generous on purpose, since a broken file is another tool's problem.
        for (const m of f.text.matchAll(/"((?:@[\w.-]+\/)?[\w.-]+)"\s*:\s*"/g)) npm.add(m[1]);
      }
    } else if (TS_CONFIG.test(f.path)) {
      for (const m of f.text.matchAll(/"([^"\n]+?)\*?"\s*:\s*\[/g)) aliases.push(m[1].replace(/\*.*$/, ''));
    } else if (DENO_MAP.test(f.path)) {
      const at = f.text.search(/"imports"\s*:\s*\{/);
      if (at >= 0) for (const m of f.text.slice(at, f.text.indexOf('}', at) + 1).matchAll(/"([^"\n]+)"\s*:\s*"/g)) aliases.push(m[1]);
    } else if (PY_MANIFEST.test(f.path)) {
      hasPy = true;
      // requirements: one name a line; setup.cfg: indented lines under install_requires; the rest: quoted
      // "name>=1" strings and `name = ...` keys (pyproject, Pipfile, setup.py). Generous on purpose.
      const names = /requirements|\.in$/.test(f.path)
        ? [...f.text.matchAll(/^\s*(?:-e\s+\S*#egg=)?([A-Za-z0-9][\w.-]*)/gm)].map((m) => m[1])
        : [...f.text.matchAll(/["']([A-Za-z0-9][\w.-]*)\s*(?:\[[^\]]*\])?\s*(?:[<>=!~;@ ].*?)?["']|^\s*([A-Za-z0-9][\w.-]*)\s*=|^[ \t]+([A-Za-z0-9][\w.-]*)\s*(?:\[[^\]]*\])?\s*(?:[<>=!~;,]|$)/gm)].map((m) => m[1] || m[2] || m[3]);
      for (const n of names) {
        const k = norm(n); py.add(k);
        for (const a of PY_ALIASES[k] || []) py.add(norm(a));
        for (const stripped of [k.replace(/^python_/, ''), k.replace(/^py(?=[a-z])/, ''), k.replace(/_python$/, ''), k.split('_')[0]]) py.add(stripped);
      }
    }
  }
  const out = { npm, npmPinned, py, local, ambient, aliases, hasNpm, hasPy, npmDirs, npmIn };
  cache.set(ctx, out);
  return out;
}

