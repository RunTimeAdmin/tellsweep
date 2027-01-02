// An MCP server started through a shell: cmd /c, bash -c, sh -c, powershell -Command. The server line becomes a
// shell command, so quoting, variables and anything else in the string are the shell's to interpret, and the
// config stops saying plainly what it runs. 6 of 286 committed MCP configs in a sample did this. Usually it's a
// Windows workaround for npx; pointing command at npx.cmd, or at the program itself, does the same job.
import { MCP_FILES, mcpServers, launch } from '../mcp.mjs';
import { hideSecrets } from '../mcp-secrets.mjs';

const SHELLS = new Set(['cmd', 'bash', 'sh', 'zsh', 'powershell', 'pwsh']);
const RUN = /^(?:\/c|\/k|-c|-lc|-command|-encodedcommand)$/i;
// PowerShell takes any start of -Command and -EncodedCommand, and -ec
const POWERSHELL_RUN = /^[-/](?:c|co|com|comm|comma|comman|command|e|ec|en|enc|enco|encod|encode|encoded|encodedc|encodedco|encodedcom|encodedcomm|encodedcomma|encodedcomman|encodedcommand)$/i;
// bash -xc, sh -ec: c among other one-letter options, before any script name (deploy.sh -rc is the script's own option)
const POSIX_RUN = /^-[A-Za-z]*c[A-Za-z]*$/;
const runAt = (bin, args) => {
  const known = args.findIndex((a) => RUN.test(a));
  if (known >= 0 || bin === 'cmd') return known;
  if (bin === 'powershell' || bin === 'pwsh') {
    // what follows -File is the script and its own options
    const i = args.findIndex((a) => POWERSHELL_RUN.test(a)), file = args.findIndex((a) => /^[-/]f(?:i(?:le?)?)?$/i.test(a));
    return file >= 0 && file < i ? -1 : i;
  }
  const i = args.findIndex((a) => !a.startsWith('-'));
  return args.slice(0, i < 0 ? undefined : i).findIndex((a) => POSIX_RUN.test(a));
};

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
      const i = SHELLS.has(bin) ? runAt(bin, args) : -1;
      if (i >= 0) out.push({ at, snippet: `${name}: ${bin} ${hideSecrets(server, args.slice(0, i + 2).join(' ')).slice(0, 60)}` });
    }
    return out;
  },
};
