// An MCP server started through a shell: cmd /c, bash -c, sh -c, powershell -Command. The server line becomes a
// shell command, so quoting, variables and anything else in the string are the shell's to interpret, and the
// config stops saying plainly what it runs. 6 of 286 committed MCP configs in a sample did this. Usually it's a
// Windows workaround for npx; pointing command at npx.cmd, or at the program itself, does the same job.
import { MCP_FILES, mcpServers, launch } from '../mcp.mjs';

const SHELLS = new Set(['cmd', 'bash', 'sh', 'zsh', 'powershell', 'pwsh']);
const RUN = /^(?:\/c|\/k|-c|-lc|-command|-encodedcommand)$/i;

export default {
  id: 'mcp-shell-wrapper',
  severity: 'P2',
  category: 'mcp',
  since: '0.5.0',
  what: 'An MCP server started through a shell (cmd /c, bash -c, powershell -Command) instead of running the program directly.',
  fix: 'Point "command" at the program and list its arguments in "args"; on Windows use npx.cmd rather than cmd /c npx.',
  files: MCP_FILES,
  dotfiles: true,
  check(file) {
    const out = [];
    for (const { name, server, at } of mcpServers(file)) {
      const { bin, args } = launch(server);
      const i = args.findIndex((a) => RUN.test(a));
      if (SHELLS.has(bin) && i >= 0) out.push({ at, snippet: `${name}: ${bin} ${args.slice(0, i + 2).join(' ').slice(0, 60)}` });
    }
    return out;
  },
};
