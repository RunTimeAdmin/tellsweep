// An MCP server started with npx, uvx, bunx or pnpm dlx and no version: every start runs whatever the registry
// serves that day, with the agent's access to your machine. That's how a hijacked or typosquatted package gets in.
// In a sample of 286 committed MCP configs, 101 had one. @latest counts as unpinned. OWASP's MCP security cheat
// sheet recommends pinning.
import { MCP_FILES, mcpServers, launch } from '../mcp.mjs';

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

// pkg@1.2.3, @scope/pkg@1.2.3, pkg==1.2.3, pkg@sha, a local path or URL: pinned, or not from a registry
export const pinned = (pkg) => /^@?[^@]+@(?!latest$|next$)\S+/.test(pkg) || /==|===|@git\+|^(?:\.{0,2}\/|[A-Za-z]:\\|git\+|https?:)/.test(pkg);

export default {
  id: 'mcp-unpinned-server',
  severity: 'P2',
  category: 'mcp',
  since: '0.5.0',
  what: 'An MCP server launched with npx, uvx or bunx and no version, so each start runs whatever the registry serves that day.',
  fix: 'Pin the version: "@modelcontextprotocol/server-github@2025.4.8" for npx, "mcp-server-fetch==2025.4.7" for uvx. A version pin does not pin what the package depends on: freeze those too (mcp-unfrozen-launcher says how).',
  files: MCP_FILES,
  dotfiles: true,
  check(file) {
    const out = [];
    for (const { name, server, at } of mcpServers(file)) {
      const { bin, args } = launch(server);
      if (!RUNNERS.has(bin) && bin !== 'pnpm') continue;
      const pkg = packageOf(bin, args);
      if (pkg && !pinned(pkg)) out.push({ at, snippet: `${name}: ${bin} ${pkg}` });
    }
    return out;
  },
};
