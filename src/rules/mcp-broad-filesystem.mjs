// A filesystem MCP server given the whole disk, a whole home folder, or a folder of credentials. The server reads and
// writes everything under the folders it is given, so /, ~ or C:\Users\me hands the agent ~/.ssh, ~/.aws, browser
// profiles and every other project, and a poisoned page or issue that steers the agent gets them too. In a January
// 2027 sample of committed MCP configs, most filesystem servers were given the project folder or one below home, and
// both pass: the near miss is /home/me/projects/app. So do /tmp and a path from a variable this file doesn't set.
import { MCP_FILES, mcpServers, launch } from '../mcp.mjs';

const FILESYSTEM = /file-?system/i;
const HOME = String.raw`(?:~|\$HOME|\$\{(?:env:)?HOME\}|\$\{userHome\}|%USERPROFILE%|\$\{(?:env:)?USERPROFILE\}|\/(?:home|Users)\/[^/]+|\/root|(?:\/mnt\/[a-z]|[a-z]:)\/Users\/[^/]+)`;
const BROAD = [
  [/^(?:\/|[a-z]:|\/mnt\/[a-z])$/i, 'the whole disk'],
  [/^(?:\/home|\/Users|(?:\/mnt\/[a-z]|[a-z]:)\/Users)$/i, 'every home folder'],
  [new RegExp(`^${HOME}$`, 'i'), 'a whole home folder'],
  [/^(?:\/(?:private\/)?(?:etc|var)|\/var\/(?:log|run)|[a-z]:\/Windows|[a-z]:\/Program Files|%SYSTEMROOT%|%APPDATA%)$/i, 'a system folder'],
  [new RegExp(`^${HOME}/(?:\\.config|\\.(?:ssh|aws|gnupg|kube|docker|azure)(?:/.*)?)$`, 'i'), 'a folder that holds credentials'],
];

// C:\Users\me\ and C:/Users/me alike, and ${DIR:-/} as its default
const tidy = (p) => {
  const s = p.trim().replace(/^\$\{\w+:-([\s\S]*)\}$/, '$1').replace(/^file:\/\/(?=\/)/, '').replace(/\\+/g, '/');
  let end = s.length;
  while (end > 1 && s[end - 1] === '/') end--;
  return s.slice(0, end);
};

/* the folders on the reader's machine that the server is given */
function folders(bin, args) {
  if (bin !== 'docker' && bin !== 'podman') return args.map((a) => a.replace(/^--?[\w-]+=/, '')).filter((a) => a && !a.startsWith('-'));
  // in a container only the mounts are the reader's folders
  const out = [];
  args.forEach((a, i) => {
    const m = /^(-v|--volume|--mount)(?:=([\s\S]*))?$/.exec(a);
    if (!m) return;
    const spec = m[2] ?? args[i + 1] ?? '';
    const from = m[1] === '--mount' ? /(?:^|,)(?:src|source)=([^,]*)/.exec(spec)?.[1] : /^((?:[A-Za-z]:(?=[\\/]))?(?:\$\{[^}]*\}|[^:$]|\$(?!\{))*):/.exec(spec)?.[1];
    if (from) out.push(from);
  });
  return out;
}

export default {
  id: 'mcp-broad-filesystem',
  severity: 'P1',
  category: 'mcp',
  since: '0.45.0',
  what: 'A filesystem MCP server given the whole disk (/, C:\\), a whole home folder (~, /home/me), a system folder (/etc) or a folder of credentials (~/.ssh), so the agent can read and change everything in it.',
  fix: 'Give it only the folders the work needs, such as "./docs" or "${workspaceFolder}" in VS Code and Cursor, in place of "/" or "/home/me".',
  files: MCP_FILES,
  dotfiles: true,
  check(file) {
    const out = [];
    for (const { name, server, at } of mcpServers(file)) {
      const { cmd, bin, args } = launch(server);
      if (![name, cmd, ...args].some((a) => FILESYSTEM.test(a))) continue;
      const bad = [];
      for (const folder of folders(bin, args)) {
        const kind = BROAD.find(([re]) => re.test(tidy(folder)))?.[1];
        if (kind) bad.push(`${folder} (${kind})`);
      }
      if (bad.length) out.push({ at, snippet: `${name}: ${bad.slice(0, 3).join(', ')}${bad.length > 3 ? `, and ${bad.length - 3} more` : ''}` });
    }
    return out;
  },
};
