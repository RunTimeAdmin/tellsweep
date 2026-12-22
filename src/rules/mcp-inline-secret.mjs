// An MCP server's API key written straight into the config, in its env, its headers or its arguments, instead of
// read from the environment. .mcp.json and .vscode/mcp.json are made to be committed, so the key goes with them.
// In a sample of 286 committed MCP configs, 7 held a live-looking key. The value is masked in the report.
// Placeholders are left alone: ${VAR} and $VAR references, <your-key>, YOUR_KEY_HERE, an all-caps name, a value
// that repeats its own key's name, and anything with no digit in it. OWASP's MCP security cheat sheet says the same.
import { MCP_FILES, mcpServers, launch } from '../mcp.mjs';

const KEY = /api[_-]?key|token|secret|password|passwd|credential|private[_-]?key|access[_-]?key|authorization/i;
const STAND_IN = /\$\{[^}]*\}|^\$[A-Za-z_]\w*$|\{\{[^}]*\}\}|<[^>]*>|your[-_ ]|YOUR|REPLACE|CHANGE_?ME|EXAMPLE|example|PLACEHOLDER|XXX|xxx|\.\.\.|fake|dummy|sample|(.)\1{7,}/;
const ARG = /^--?(?:api[-_]?key|access[-_]?token|auth[-_]?token|token|secret|password)(?:=(.*))?$/i;

const looksLive = (name, v) => typeof v === 'string' && v.replace(/^Bearer\s+/i, '').length >= 16 && !STAND_IN.test(v) && /\d/.test(v) && /[A-Za-z]/.test(v)
  && !/^[A-Z][A-Z0-9_]+$/.test(v) && !(name && v.toUpperCase().includes(name.toUpperCase())) && !/\s/.test(v.replace(/^Bearer\s+/i, ''));
const mask = (v) => { const s = v.replace(/^Bearer\s+/i, ''); return `${s.slice(0, 4)}... (${s.length} characters)`; };

export default {
  id: 'mcp-inline-secret',
  severity: 'P1',
  category: 'mcp',
  since: '0.5.0',
  what: 'An API key or token written into an MCP server config (.mcp.json, .cursor/mcp.json, .vscode/mcp.json, .codex/config.toml) instead of read from the environment.',
  fix: 'Revoke the key, then pass it in from the environment: "env": { "API_KEY": "${API_KEY}" } (or ${env:API_KEY} in VS Code). Codex takes the variable\'s name instead: env_vars = ["API_KEY"], or bearer_token_env_var or env_http_headers for a server with a url.',
  files: MCP_FILES,
  dotfiles: true,
  check(file) {
    const out = [];
    const at = (v, fallback) => { const i = file.text.indexOf(v); return i < 0 ? fallback : i; };
    for (const { name, server, at: where } of mcpServers(file)) {
      for (const bag of [server.env, server.headers]) {
        if (!bag || typeof bag !== 'object') continue;
        for (const [k, v] of Object.entries(bag)) if (KEY.test(k) && looksLive(k, v)) out.push({ at: at(v, where), snippet: `${name}: ${k} = ${mask(v)}` });
      }
      const { args } = launch(server);
      args.forEach((a, i) => {
        const m = ARG.exec(a);
        if (!m) return;
        const v = m[1] ?? args[i + 1] ?? '';
        if (looksLive('', v)) out.push({ at: at(v, where), snippet: `${name}: ${a.split('=')[0]} ${mask(v)}` });
      });
    }
    return out;
  },
};
