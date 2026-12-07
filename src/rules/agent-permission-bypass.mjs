// A coding agent's safety prompts switched off in a file the whole team shares. A project's .claude/settings.json
// applies to everyone who opens the repository with Claude Code, and a project's .codex/config.toml to everyone who
// runs Codex in it, so a setting someone chose for their own session becomes everyone's: any shell command, any file
// write, no question asked. That includes a command planted by a poisoned issue, web page or dependency.
// The checks follow agent-config-audit's PERM-001, PERM-003 and PERM-009 (Muhammad Basit Ali, MIT); see LICENSES/.
// GitHub code search finds about 1,300 committed .claude/settings.json files with bypassPermissions in them and
// about 500 .codex/config.toml files with danger-full-access (December 2026).
// settings.local.json is ai-tool-file's: it shouldn't be committed at all.
const FILES = /(?:^|\/)\.claude\/settings\.json$|(?:^|\/)\.codex\/config\.toml$/;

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
  if (p.defaultMode === 'bypassPermissions') out.push({ at: at(file.text, 'bypassPermissions'), snippet: '"defaultMode": "bypassPermissions"' });
  for (const rule of Array.isArray(p.allow) ? p.allow : []) {
    if (typeof rule !== 'string') continue;
    if (ALL_BASH.test(rule.trim())) out.push({ at: at(file.text, JSON.stringify(rule)), snippet: `"allow": [${JSON.stringify(rule)}]` });
    else if (/--dangerously-skip-permissions\b/.test(rule)) out.push({ at: at(file.text, JSON.stringify(rule)), snippet: `"allow": [${JSON.stringify(rule)}]` });
  }
  return out;
}

function codex(file) {
  const out = [];
  for (const m of file.text.matchAll(/^[ \t]*sandbox_mode[ \t]*=[ \t]*["']danger-full-access["']/gm)) out.push({ at: m.index, snippet: m[0].trim() });
  return out;
}

export default {
  id: 'agent-permission-bypass',
  severity: 'P1',
  what: 'A coding agent\'s permission prompts turned off for everyone who opens the repository: "defaultMode": "bypassPermissions" or "Bash" allowed outright in .claude/settings.json, or sandbox_mode = "danger-full-access" in .codex/config.toml.',
  fix: 'Take it out of the shared file and allow the specific commands the project needs ("Bash(npm test:*)"). Anyone who wants it for themselves can set it in .claude/settings.local.json or ~/.codex/config.toml, which stay on their own machine.',
  files: FILES,
  dotfiles: true,
  check: (file) => (file.path.endsWith('.toml') ? codex(file) : claude(file)),
};
