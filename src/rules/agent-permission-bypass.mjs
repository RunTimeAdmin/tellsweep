// A coding agent's safety prompts switched off in a file the whole team shares. A project's .claude/settings.json
// applies to everyone who opens the repository with Claude Code, and a project's .codex/config.toml to everyone who
// runs Codex in it, so a setting someone chose for their own session becomes everyone's: any shell command, any file
// write, no question asked. That includes a command planted by a poisoned issue, web page or dependency.
// The checks follow agent-config-audit's PERM-001, PERM-003 and PERM-009 (Muhammad Basit Ali, MIT); see LICENSES/.
// "bypassPermissions" itself is P2 in the two places where Claude Code has stopped honoring it: "defaultMode" in a
// project's settings (ignored since 2.1.257, September 1, 2026) and "permissionMode" in a subagent (since 2.1.267,
// September 9). Older versions still obey both, and the line says prompts are off when they aren't. Everything else
// here stays P1, because it still works. Checked in December 2026 by running versions from 2.1.252 to 2.1.356 against a stub API:
// "allow": ["Bash"] ran a command unasked in a trusted folder, and "allowed-tools: Bash" in a skill or slash command
// did in a folder nobody had trusted. (Auto mode drops a blanket Bash rule; Manual mode and claude -p don't.)
// GitHub code search finds about 1,300 committed .claude/settings.json files with bypassPermissions in them and
// about 500 .codex/config.toml files with danger-full-access (December 2026).
// The same goes for a workspace's .vscode/settings.json turning on VS Code's global auto-approve for agent tools
// ("chat.tools.autoApprove": true is the line the prompt injection in CVE-2025-53773 wrote to get code execution),
// and for Cursor's CLI allowed to run any shell command in a project's .cursor/cli.json. In a December 2026 code
// search sample, 72 of 118 committed .vscode/settings.json files that mention auto-approve turn it on for every
// tool, and 30 of 180 repositories with a .cursor/cli.json allow Shell(*) or Shell(**).
// Agent extensions such as Roo Code, Kilo Code and Antigravity read "<extension>.allowedCommands" from the same file,
// and ["*"] lets them run any command: 6 of 39 sampled workspaces that set one.
// settings.local.json is ai-tool-file's: it shouldn't be committed at all.
// A skill or slash command can pre-approve tools too: "allowed-tools: Bash" in its front matter lets the agent run
// any shell command, without asking, while the skill is active, and a skill comes from anyone who publishes one. A
// subagent file can set "permissionMode: bypassPermissions" for itself. Scoped entries ("Bash(git status:*)") are
// fine. These cases come from ponytail-sec's skill-guard and its tests (Andy Pitcher, MIT; see LICENSES/), including
// a "\u0042ash" escape and a key given twice. In MalSkills' 795 skills (benign and malicious) 18 set allowed-tools
// and none allowed Bash outright, so this should be rare.
const MARKDOWN = /(?:^|\/)SKILL\.md$|(?:^|\/)(?:commands|agents)\/(?:[^/]+\/)*[^/]+\.md$/i;
const FILES = /(?:^|\/)\.claude\/settings\.json$|(?:^|\/)\.codex\/config\.toml$|(?:^|\/)\.vscode\/settings\.json$|(?:^|\/)\.cursor\/cli\.json$/;
const ALL_FILES = new RegExp(`${FILES.source}|${MARKDOWN.source}`, 'i');

// JSON with comments and trailing commas, as Claude Code accepts
const loose = (t) => t.replace(/("(?:\\.|[^"\\])*")|\/\/[^\n]*|\/\*[\s\S]*?\*\//g, (m, s) => s ?? '').replace(/,(\s*[}\]])/g, '$1');
// every shell command: Bash on its own or with a pattern that matches anything
const ALL_BASH = /^Bash(?:\((?:\*|:\*|\*\*|\*:\*)\))?$/;
const at = (text, needle) => { const i = text.indexOf(needle); return i < 0 ? null : i; };

function claude(file) {
  let j;
  try { j = JSON.parse(loose(file.text)); } catch { return []; }
  const p = j && typeof j.permissions === 'object' && j.permissions ? j.permissions : {};
  const out = [];
  if (p.defaultMode === 'bypassPermissions') out.push({ at: at(file.text, 'bypassPermissions'), snippet: '"defaultMode": "bypassPermissions"', severity: 'P2' });
  for (const rule of Array.isArray(p.allow) ? p.allow : []) {
    if (typeof rule !== 'string') continue;
    if (ALL_BASH.test(rule.trim())) out.push({ at: at(file.text, JSON.stringify(rule)), snippet: `"allow": [${JSON.stringify(rule)}]` });
    else if (/--dangerously-skip-permissions\b/.test(rule)) out.push({ at: at(file.text, JSON.stringify(rule)), snippet: `"allow": [${JSON.stringify(rule)}]` });
  }
  return out;
}

// VS Code: approve every tool call, or every terminal command (true, or a pattern that matches anything)
const ANY_PATTERN = /^(?:\*|\/\^?\.\*\$?\/[a-z]*|\/\^?\.\+\$?\/[a-z]*)$/;
function vscode(file) {
  let j;
  try { j = JSON.parse(loose(file.text)); } catch { return []; }
  if (!j || typeof j !== 'object') return [];
  const out = [];
  for (const key of ['chat.tools.autoApprove', 'chat.tools.global.autoApprove']) {
    if (j[key] === true) out.push({ at: at(file.text, JSON.stringify(key)), snippet: `"${key}": true` });
  }
  // Roo Code, Kilo Code, Antigravity and other agent extensions: "<extension>.allowedCommands": ["*"]
  for (const [key, v] of Object.entries(j)) {
    if (/\.allowedCommands$/i.test(key) && Array.isArray(v) && v.some((c) => typeof c === 'string' && c.trim() === '*')) out.push({ at: at(file.text, JSON.stringify(key)), snippet: `"${key}": ["*"]` });
  }
  const term = j['chat.tools.terminal.autoApprove'];
  if (term === true) out.push({ at: at(file.text, '"chat.tools.terminal.autoApprove"'), snippet: '"chat.tools.terminal.autoApprove": true' });
  else if (term && typeof term === 'object') {
    for (const [pattern, v] of Object.entries(term)) {
      if ((v === true || v?.approve === true) && ANY_PATTERN.test(pattern.trim())) out.push({ at: at(file.text, JSON.stringify(pattern)), snippet: `"chat.tools.terminal.autoApprove": { ${JSON.stringify(pattern)}: true }` });
    }
  }
  return out;
}

// Left alone on purpose in .claude/settings.json: "defaultMode": "dontAsk", which refuses whatever isn't allowed
// already instead of asking, so it is stricter than the default; and "enableAllProjectMcpServers": true, which teams
// set on purpose for servers in the same repository (the mcp-* rules read those).

// Cursor's CLI: Shell(*) or Shell(**) lets the agent run any command
function cursor(file) {
  let j;
  try { j = JSON.parse(loose(file.text)); } catch { return []; }
  const allow = j?.permissions?.allow;
  return (Array.isArray(allow) ? allow : []).filter((r) => typeof r === 'string' && /^Shell(?:\((?:\*{1,2}|\*:\*)\))?$/.test(r.trim()))
    .map((r) => ({ at: at(file.text, JSON.stringify(r)), snippet: `"allow": [${JSON.stringify(r)}]` }));
}

/* { key: [raw value lines] } of a leading front matter block; a key given twice keeps every value */
function frontMatter(text) {
  const lines = text.replace(/^\ufeff/, '').split('\n');
  if (!/^---[ \t]*$/.test(lines[0] ?? '')) return null;
  const keys = [];
  let at = lines[0].length + 1;
  for (const line of lines.slice(1)) {
    if (/^---[ \t]*$/.test(line)) return keys;
    // a key can be quoted: "allowed-tools": Bash is the same key to a YAML reader
    // (and "allowed\u002dtools" too)
    const m = /^(?:"((?:[^"\\]|\\.)*)"|'([^']*)'|([A-Za-z_][\w-]*))[ \t]*:(.*)$/.exec(line);
    if (m) keys.push({ key: m[1] === undefined ? m[2] ?? m[3] : unescape(m[1]), values: [m[4]], at });
    else if (keys.length && (/^[ \t]/.test(line) || /^-[ \t]/.test(line))) keys[keys.length - 1].values.push(line);
    at += line.length + 1;
  }
  return null;
}
// "\u0042ash", "\x42ash" and "\U00000042ash" in a quoted YAML string (or a TOML one, but \x) are all Bash
const unescape = (s) => s.replace(/\\(?:u([0-9a-fA-F]{4})|x([0-9a-fA-F]{2})|U([0-9a-fA-F]{8}))/g, (m, u, x, U) => {
  const cp = parseInt(u || x || U, 16);
  return cp <= 0x10ffff ? String.fromCodePoint(cp) : m;
});
// tool names from "Read, Bash", "[Read, Bash]" or a YAML list; the parentheses of a scoped entry stay whole
const toolNames = (values) => unescape(values.map((v) => v.replace(/^[ \t]*-[ \t]*/, '')).join(' '))
  .match(/[\w.*-]+\([^)]*\)|[\w.*-]+/g) || [];

function markdown(file) {
  const fm = frontMatter(file.text);
  if (!fm) return [];
  const out = [];
  for (const { key, values, at } of fm) {
    if (key === 'allowed-tools') {
      for (const tool of toolNames(values)) if (ALL_BASH.test(tool)) out.push({ at, snippet: `allowed-tools: ${tool}` });
    } else if (key === 'permissionMode' && /\bbypassPermissions\b/.test(unescape(values.join(' ')))) {
      out.push({ at, snippet: 'permissionMode: bypassPermissions', severity: 'P2' });
    }
  }
  return out;
}

// Codex: sandbox_mode = "danger-full-access", or default_permissions = ":danger-full-access", the built-in profile
// that newer releases use for the same thing. approval_policy = "never" is left alone: it means "don't ask", and with
// the sandbox still on a command that needs more simply fails, which is how a CI run is meant to be set up.
const CODEX = { sandbox_mode: 'danger-full-access', default_permissions: ':danger-full-access' };
// key = "value" at the start of a line, after a dotted prefix (profiles.x.sandbox_mode) or in an inline table. The
// key can be bare or quoted, and the string can be one of TOML's four kinds
const SETTING = /(?:^|[{,.])[ \t]*(?:"((?:[^"\\\n]|\\.){1,80})"|'([^'\n]{1,80})'|([\w-]{1,80}))[ \t]*=[ \t]*("{3}|'{3}|"|')\n?((?:[^\\\n]|\\.)*?)\4/gm;
function codex(file) {
  const out = [];
  for (const m of file.text.matchAll(SETTING)) {
    const key = m[1] === undefined ? m[2] ?? m[3] : unescape(m[1]);
    // a basic TOML string decodes \u and \U escapes ("\u0064anger-full-access"); a literal one ('...') doesn't
    const value = m[4][0] === '"' ? unescape(m[5]) : m[5];
    if (!Object.hasOwn(CODEX, key) || CODEX[key] !== value) continue;
    if (/^[ \t]*#/.test(file.text.slice(file.text.lastIndexOf('\n', m.index - 1) + 1, m.index + 1))) continue; // commented out
    out.push({ at: m.index, snippet: m[0].replace(/^[{,.]/, '').trim() });
  }
  return out;
}

export default {
  id: 'agent-permission-bypass',
  severity: 'P1',
  category: 'agent',
  since: '0.6.0',
  what: 'A coding agent\'s permission prompts turned off for everyone who opens the repository: "Bash" allowed outright in .claude/settings.json, sandbox_mode = "danger-full-access" (or default_permissions = ":danger-full-access") in .codex/config.toml, "chat.tools.autoApprove": true or "roo-cline.allowedCommands": ["*"] in .vscode/settings.json, "Shell(*)" in .cursor/cli.json, "allowed-tools: Bash" in a skill or slash command. P2 for "defaultMode": "bypassPermissions" in .claude/settings.json and "permissionMode: bypassPermissions" in a subagent: Claude Code ignores them since 2.1.257 and 2.1.267, and older versions still obey them.',
  fix: 'Take it out of the shared file and allow the specific commands the project needs ("Bash(npm test:*)", "Shell(npm test)"). Anyone who wants it for themselves can set it in their own user settings (~/.claude/settings.json, ~/.codex/config.toml, VS Code\'s user settings, ~/.cursor/cli-config.json), which stay on their own machine. A skill or slash command should name the commands it runs (allowed-tools: Bash(git diff:*)); a subagent can leave permissionMode out and follow the session\'s.',
  files: ALL_FILES,
  dotfiles: true,
  check: (file) => (MARKDOWN.test(file.path) ? markdown(file) : file.path.endsWith('.toml') ? codex(file) : file.path.endsWith('.vscode/settings.json') ? vscode(file)
    : file.path.endsWith('.cursor/cli.json') ? cursor(file) : claude(file)),
};
