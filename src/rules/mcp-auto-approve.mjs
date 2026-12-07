// An MCP server whose risky tools run without asking, in a config the whole team shares. Roo Code and Cline read
// "alwaysAllow", Kiro and others read "autoApprove": a list of tool names the agent may call with no prompt. Listing
// a read-only tool is a reasonable choice; listing one that runs commands or code, executes SQL, or writes files
// means anything that steers the agent (a poisoned issue, page or tool result) can do that too. "*" approves every
// tool, and Gemini CLI's "trust": true skips every confirmation for that server.
// In a December 2026 code search sample, 40 of 176 repositories with a committed .roo/mcp.json pre-approve a tool
// that runs commands, SQL or writes (execute_sql and apply_migration were the most common), as do 10 of 180 with an
// "autoApprove" list (mostly Kiro), and 122 of 199 .gemini/settings.json files that mention trust set it to true.
// Gemini's docs: "bypasses all tool call confirmations for this server ... only for servers you completely control".
import { MCP_FILES, mcpServers } from '../mcp.mjs';

// tool names that run something or change files: judged by name, so read-only tools such as query-docs stay out
const RISKY = /^(?:bash|shell|terminal|exec|execute|eval)$|^Bash\b|(?:^|[_-])(?:exec|execute)(?:[_-]|$)|(?:^|[_-])run[_-]?(?:command|code|script|python|shell|sql|console[_-]?command)|(?:^|[_-])sql$|apply[_-]migration|(?:^|[_-])(?:write|edit|delete)[_-]?file$|create[_-]or[_-]update[_-]file|push[_-]files|(?:cli|shell)[_-]command$|docker[_-]run|browser[_-](?:eval|run[_-]code)/i;

export default {
  id: 'mcp-auto-approve',
  severity: 'P2',
  category: 'mcp',
  since: '0.7.0',
  what: 'An MCP server\'s tools approved in advance in a shared config: "trust": true, a "*" in alwaysAllow or autoApprove, or a pre-approved tool that runs commands or code, executes SQL, or writes files.',
  fix: 'Take the risky tools (or "*", or "trust": true) out of the committed config and keep only read-only tools there. Anyone who wants fewer prompts can approve tools in their own user-level settings.',
  files: MCP_FILES,
  dotfiles: true,
  check(file) {
    const out = [];
    for (const { name, server, at } of mcpServers(file)) {
      if (server.trust === true) { out.push({ at, snippet: `${name}: "trust": true` }); continue; }
      for (const key of ['alwaysAllow', 'autoApprove']) {
        const list = Array.isArray(server[key]) ? server[key].map(String) : [];
        const bad = list.filter((t) => t.trim() === '*' || RISKY.test(t.trim()));
        if (bad.length) out.push({ at, snippet: `${name}: "${key}": [${bad.slice(0, 3).map((t) => JSON.stringify(t)).join(', ')}${bad.length > 3 ? `, and ${bad.length - 3} more` : ''}]` });
      }
    }
    return out;
  },
};
