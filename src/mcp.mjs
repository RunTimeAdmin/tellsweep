// What the MCP rules share: which files are MCP client configs, and the servers each one starts. The shapes are the
// ones the clients document: "mcpServers" (Claude Code's .mcp.json, Claude Desktop, Cursor, Windsurf, Cline, Roo,
// Gemini CLI), "servers" (VS Code's .vscode/mcp.json), "context_servers" (Zed) and [mcp_servers.<name>] in Codex's
// .codex/config.toml, which Codex loads for everyone who trusts the project. A file that doesn't parse, or holds none
// of these, has no servers: these rules never guess. A server that is switched off (Codex's enabled = false, Cline's
// "disabled": true) still counts: its key is in the repository all the same, and one word turns it back on.
import { parseToml } from './toml.mjs';

// A Claude Code plugin can declare its servers inline, under "mcpServers" in .claude-plugin/plugin.json.
export const MCP_FILES = /(?:^|\/)(?:\.?mcp(?:_config)?\.json|(?:cline_)?mcp_settings\.json|claude_desktop_config\.json|\.gemini\/settings\.json|\.zed\/settings\.json|\.claude-plugin\/plugin\.json|\.codex\/config\.toml)$/i;

// JSON with comments and trailing commas, which VS Code and Zed allow
const loose = (t) => t.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, s) => s ?? '').replace(/,(\s*[}\]])/g, '$1');

// Codex's own names for what the JSON clients call "headers", next to the two other places it takes a secret
const secretsOf = (s) => ({ ...s.http_headers, ...(s.bearer_token && { bearer_token: s.bearer_token }), ...(s.oauth?.client_secret && { client_secret: s.oauth.client_secret }) });
function codexServers(text) {
  let toml;
  try { toml = parseToml(text); } catch { return []; }
  const bag = Object.hasOwn(toml.data, 'mcp_servers') ? toml.data.mcp_servers : null;
  if (!bag || typeof bag !== 'object' || Array.isArray(bag)) return [];
  return Object.entries(bag).filter(([, s]) => s && typeof s === 'object' && !Array.isArray(s))
    .map(([name, s]) => ({ name, server: { ...s, headers: secretsOf(s) }, at: toml.at(s) }));
}

/* [{ name, server, at }] for each server the file configures; at is where its name sits in the text */
export function mcpServers(file) {
  if (/\.toml$/i.test(file.path)) return codexServers(file.text);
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

/* a list from a config as strings. An object in it becomes '', not String(it): one with a key called toString throws,
   which would end the scan */
export const strings = (list) => (Array.isArray(list) ? list.map((v) => (v !== null && typeof v === 'object' ? '' : String(v))) : []);

/* the command a server runs and its arguments, as strings */
export function launch(server) {
  const cmd = typeof server.command === 'string' ? server.command : typeof server.command?.path === 'string' ? server.command.path : '';
  const args = strings(Array.isArray(server.args) ? server.args : server.command?.args);
  return { cmd, bin: cmd.split(/[\\/]/).pop().replace(/\.(?:exe|cmd)$/i, '').toLowerCase(), args };
}
