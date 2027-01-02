// An MCP server started with npx, uvx, bunx or pnpm dlx and no version: every start runs whatever the registry
// serves that day, with the agent's access to your machine. That's how a hijacked or typosquatted package gets in.
// In a sample of 286 committed MCP configs, 101 had one. @latest counts as unpinned, and so does a range. OWASP's MCP security cheat
// sheet recommends pinning.
import { project, NPM_MANIFEST } from '../manifests.mjs';
import { MCP_FILES, mcpServers, launch } from '../mcp.mjs';
import { hideSecrets } from '../mcp-secrets.mjs';

export const RUNNERS = new Set(['npx', 'uvx', 'bunx', 'pnpx']);
// flags that take a value, so the word after them isn't the package
const TAKES_VALUE = /^(?:-p|--package|--from|--with|--python|-c|--call|--registry|--cache|--index-url|--extra-index-url|--exclude-newer|--exclude-newer-package|--before)$/;

export function packageOf(bin, args) {
  let i = bin === 'pnpm' ? args.indexOf('dlx') + 1 : 0;
  if (bin === 'pnpm' && i === 0) return null;
  // uvx --from pkg==1.2 tool, npx -p pkg@1 tool: the flag names the package
  const from = args.findIndex((a) => /^(?:--from|--package|-p)(?:=|$)/.test(a));
  if (from >= 0) return args[from].includes('=') ? args[from].split('=').slice(1).join('=') : args[from + 1] ?? null;
  for (; i < args.length; i++) {
    const a = args[i];
    if (TAKES_VALUE.test(a)) { i++; continue; }
    if (a.startsWith('-')) continue;
    return a;
  }
  return null;
}

// Pinned: one exact version (pkg@1.2.3, @scope/pkg@1.2.3, pkg==1.2.3), a git URL at a commit or a version tag, or
// something that isn't from a registry (a local path, a tarball's URL). A range (pkg@^1.0.0, pkg@1, pkg==1.*), a
// dist-tag (pkg@canary) and a git URL with no commit or a branch's name move without the config changing. uvx reads
// pkg@1.2 as exactly 1.2, so there a short version is a pin. A version from a variable (pkg@${VERSION}) can't be
// read here and is left alone.
const LOCAL = /^(?:\.{0,2}\/|~\/|[A-Za-z]:[\\/]|file:|link:)/;
const EXACT = /^=?v?\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
const PYTHON = /^=?=?=?\s*v?\d+(?:\.\d+)*(?:[-_.]?(?:a|b|c|rc|alpha|beta|post|dev)[-_.]?\d*)*(?:\+[\w.]+)?$/i;
const VARIABLE = /\$\{?\w|%\w+%|\{\{/;
const GIT = /^(?:git\+|git:|github:|gitlab:|bitbucket:)|\.git(?:[#@]|$)/;
const REF = /^(?:[0-9a-f]{7,40}|v?\d+\.\d+\.\d+\S*)$/i;
export function pinned(pkg, bin = 'npx') {
  if (LOCAL.test(pkg)) return true;
  // name@git+https://... and pip's "name @ git+https://...": what follows the @ is what runs
  const named = /^@?[^@:]+?\s*@\s*((?:git\+|git:|github:|gitlab:|bitbucket:|https?:|file:|link:|\.{0,2}\/).*)$/.exec(pkg);
  if (named) return pinned(named[1], bin);
  if (GIT.test(pkg)) {
    const [url, hash = ''] = pkg.split('#');
    // npm: url#ref; uv and pip: url@ref, after the last slash, so the @ of git@github.com isn't one
    const ref = /[^/]@([^/@]+)$/.exec(url.slice(url.lastIndexOf('/')))?.[1] ?? (/^(?:subdirectory|egg)=/.test(hash) ? '' : hash);
    return VARIABLE.test(ref) || REF.test(ref);
  }
  if (/^https?:/.test(pkg)) return true;
  const eq = pkg.indexOf('==');
  if (eq >= 0) { const v = pkg.slice(eq).split(/[;,]/)[0].trim(); return VARIABLE.test(v) || PYTHON.test(v); }
  const at = pkg.indexOf('@', 1);
  if (at < 0) return false;
  const version = pkg.slice(at + 1);
  if (version.startsWith('npm:')) return pinned(version.slice(4), bin); // an alias
  return VARIABLE.test(version) || (bin === 'uvx' ? PYTHON : EXACT).test(version);
}

// npx runs the copy a project has installed, so a bare name declared in a package.json next to the config or above it is
// as pinned as that project's lockfile. A tag or a range (pkg@latest) goes to the registry all the same,
// and Claude Desktop starts its servers outside any project.
function installed(file, ctx, bin, pkg) {
  if (bin !== 'npx' || /claude_desktop_config/i.test(file.path) || !/^(?:@[\w.-]+\/)?[\w.-]+$/.test(pkg)) return false;
  const dir = file.path.replace(/(?:^|\/)(?:\.[\w-]+\/)?[^/]*$/, '');
  return [...project(ctx).npmIn].some(([d, deps]) => (!d || dir === d || dir.startsWith(d + '/')) && deps.has(pkg));
}

export default {
  id: 'mcp-unpinned-server',
  severity: 'P2',
  category: 'mcp',
  since: '0.5.0',
  what: 'An MCP server launched with npx, uvx or bunx and no exact version (none, @latest, a range such as @^1.0.0, or a git URL with no commit), so each start runs whatever the registry serves that day.',
  fix: 'Pin the version: "@modelcontextprotocol/server-github@2025.4.8" for npx, "mcp-server-fetch==2025.4.7" for uvx. A version pin does not pin what the package depends on: freeze those too (mcp-unfrozen-launcher says how).',
  files: new RegExp(`${MCP_FILES.source}|${NPM_MANIFEST.source}`, MCP_FILES.flags),
  dotfiles: true,
  check(file, ctx) {
    const out = [];
    if (!MCP_FILES.test(file.path)) return out;
    for (const { name, server, at } of mcpServers(file)) {
      const { bin, args } = launch(server);
      if (!RUNNERS.has(bin) && bin !== 'pnpm') continue;
      const pkg = packageOf(bin, args);
      if (pkg && !pinned(pkg, bin) && !installed(file, ctx, bin, pkg)) out.push({ at, snippet: `${name}: ${bin} ${hideSecrets(server, pkg)}` });
    }
    return out;
  },
};
