// An MCP server's API key written straight into the config instead of read from the environment: in its env, its
// headers, its address (?apiKey=..., /k/<key>/mcp, user:password@) or its arguments (--api-key, --header
// "Authorization: Bearer ...", -e API_KEY=..., a database URL with its password). .mcp.json and .vscode/mcp.json are
// made to be committed, so the key goes with them. The value is masked in the report. What reads as a key, and what
// is a placeholder, is in src/mcp-secrets.mjs. OWASP's MCP security cheat sheet says the same.
import { MCP_FILES, mcpServers } from '../mcp.mjs';
import { serverSecrets, maskValue } from '../mcp-secrets.mjs';

export default {
  id: 'mcp-inline-secret',
  severity: 'P1',
  category: 'mcp',
  since: '0.5.0',
  what: 'An API key, token or password written into an MCP server config (.mcp.json, .cursor/mcp.json, .vscode/mcp.json, .codex/config.toml) instead of read from the environment: in env, headers, the server\'s URL, or an argument such as --api-key, --header or a database URL.',
  fix: 'Revoke the key, then pass it in from the environment: "env": { "API_KEY": "${API_KEY}" } (or ${env:API_KEY} in VS Code and Cursor). Claude Code reads ${API_KEY} in "url", "headers" and "args" too. If the key is part of the address, send it as a header when the server takes one. Codex takes the variable\'s name instead: env_vars = ["API_KEY"], or bearer_token_env_var or env_http_headers for a server with a url.',
  files: MCP_FILES,
  dotfiles: true,
  check(file) {
    const out = [];
    for (const { name, server, at: where } of mcpServers(file)) {
      for (const { label, value } of serverSecrets(server)) {
        let at = file.text.indexOf(value, where ?? 0);
        if (at < 0) at = file.text.indexOf(value);
        out.push({ at: at < 0 ? where : at, snippet: `${name}: ${label} ${maskValue(value)}` });
      }
    }
    return out;
  },
};
