// What the MCP rules share: which files are MCP client configs, and the servers each one starts. The shapes are the
// ones the clients document: "mcpServers" (Claude Code's .mcp.json, Claude Desktop, Cursor, Windsurf, Cline, Roo,
// Gemini CLI), "servers" (VS Code's .vscode/mcp.json) and "context_servers" (Zed). A file that doesn't parse, or
// holds none of these, has no servers: these rules never guess.

// A Claude Code plugin can declare its servers inline, under "mcpServers" in .claude-plugin/plugin.json.
export const MCP_FILES = /(?:^|\/)(?:\.?mcp(?:_config)?\.json|claude_desktop_config\.json|\.gemini\/settings\.json|\.zed\/settings\.json|\.claude-plugin\/plugin\.json)$/i;

// JSON with comments and trailing commas, which VS Code and Zed allow
const loose = (t) => t.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, s) => s ?? '').replace(/,(\s*[}\]])/g, '$1');

/* [{ name, server, at }] for each server the file configures; at is where its name sits in the text */
export function mcpServers(file) {
  let j;
  try { j = JSON.parse(loose(file.text)); } catch { return []; }
  if (!j || typeof j !== 'object') return [];
  const out = [];
  for (const key of ['mcpServers', 'servers', 'context_servers']) {
    const bag = j[key];
    if (!bag || typeof bag !== 'object' || Array.isArray(bag)) continue;
    for (const [name, server] of Object.entries(bag)) {
      if (!server || typeof server !== 'object') continue;
      const at = file.text.indexOf(JSON.stringify(name));
      out.push({ name, server, at: at < 0 ? null : at });
    }
  }
  return out;
}

/* the command a server runs and its arguments, as strings */
export function launch(server) {
  const cmd = typeof server.command === 'string' ? server.command : typeof server.command?.path === 'string' ? server.command.path : '';
  const args = Array.isArray(server.args) ? server.args.map(String) : Array.isArray(server.command?.args) ? server.command.args.map(String) : [];
  return { cmd, bin: cmd.split(/[\\/]/).pop().replace(/\.(?:exe|cmd)$/i, '').toLowerCase(), args };
}
