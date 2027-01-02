// An MCP server pinned to a version but still started with npx, uvx, bunx or pnpm dlx. The pin holds the package;
// it doesn't hold the packages it depends on. The runner resolves those fresh from the registry each time it builds
// an environment, and it skips any lockfile in the project: npm packages don't ship one (npm-shrinkwrap.json is the
// exception, and none of eight popular MCP servers checked in December 2026 has one), and uvx ignores uv.lock.
// Corelight watched one pinned server run with 15 different dependency sets in five weeks, its config untouched, and
// found 23 of 35 servers whose documented install does this (Help Net Security, 13 Nov 2026; CSA, 15 Nov 2026).
// A server with no version at all is mcp-unpinned-server's finding, not this one.
//
// Frozen enough to pass: npx with --before=<date> (npm then picks the newest version of every dependency published
// before that date) and uvx with --exclude-newer <date> (the same for PyPI), on the command line or as the
// npm_config_before / UV_EXCLUDE_NEWER variable in the server's env. Starting an installed binary instead of a
// runner passes too: that's how you use a real lockfile.
import { MCP_FILES, mcpServers, launch } from '../mcp.mjs';
import { hideSecrets } from '../mcp-secrets.mjs';
import { validDate, today } from '../waivers.mjs';
import { RUNNERS, packageOf, pinned } from './mcp-unpinned-server.mjs';

const LOCAL = /^(?:\.{0,2}\/|[A-Za-z]:\\|file:)/;
const FREEZE_FLAG = { npx: /^--before(?:=|$)/, pnpx: /^--before(?:=|$)/, uvx: /^--exclude-newer(?:=|$)/ };
const FREEZE_ENV = { npx: /^npm_config_before$/i, pnpx: /^npm_config_before$/i, uvx: /^UV_EXCLUDE_NEWER$/ };

// a real date that has passed: --before= with nothing after it, a typo, "7 days" (it moves) and a date years ahead
// freeze nothing. A date from a variable can't be read here and counts
const freezes = (v) => typeof v === 'string' && (/\$\{?\w/.test(v) || (/^\d{4}-\d{2}-\d{2}(?:[T ]|$)/.test(v) && validDate(v.slice(0, 10)) && v.slice(0, 10) <= today()));
function frozen(bin, args, env) {
  if (FREEZE_FLAG[bin] && args.some((a, i) => FREEZE_FLAG[bin].test(a) && freezes(a.includes('=') ? a.slice(a.indexOf('=') + 1) : args[i + 1]))) return true;
  return !!(FREEZE_ENV[bin] && env && typeof env === 'object' && Object.entries(env).some(([k, v]) => FREEZE_ENV[bin].test(k) && freezes(v)));
}

export default {
  id: 'mcp-unfrozen-launcher',
  severity: 'P2',
  category: 'mcp',
  since: '0.13.0',
  what: 'An MCP server pinned to a version but started with npx, uvx, bunx or pnpm dlx, which resolves its dependencies fresh from the registry each time, so the code that runs can change while the version stays the same.',
  fix: 'Freeze the dependencies: add "--before=2026-11-01" to npx or "--exclude-newer", "2026-11-01" to uvx (any date you have reviewed), or install the server once from a lockfile and point "command" at the installed program.',
  files: MCP_FILES,
  dotfiles: true,
  check(file) {
    const out = [];
    for (const { name, server, at } of mcpServers(file)) {
      const { bin, args } = launch(server);
      if (!RUNNERS.has(bin) && bin !== 'pnpm') continue;
      const pkg = packageOf(bin, args);
      if (!pkg || LOCAL.test(pkg) || !pinned(pkg, bin)) continue;
      if (frozen(bin, args, server.env)) continue;
      out.push({ at, snippet: `${name}: ${bin} ${hideSecrets(server, pkg)}` });
    }
    return out;
  },
};
