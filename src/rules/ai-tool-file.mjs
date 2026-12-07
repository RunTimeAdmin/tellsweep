// Files an AI coding tool keeps for one person's session, committed by mistake. Project-wide instruction files
// such as CLAUDE.md, AGENTS.md or .cursorrules are left alone: teams commit those on purpose.
// The local-state paths come from agent-gitignore (Leawind, MIT) and chatleak (jay-tank, MIT); see LICENSES/.
// Replit Agent keeps its progress notes and installed skills under .local/ (state/replit/agent, skills,
// secondary_skills); a December 2026 code search finds about 1,500, 7,800 and 4,500 committed files there.
// Jupyter AI's .chat files are not here: the extension is used by unrelated tools too (secret-in-code still reads them).
// AGENTS.override.md is not here: the two lists disagree on whether teams commit it.

// one file of personal state
const FILE = /(?:^|\/)(?:\.aider\.(?:chat|input|llm)\.history(?:\.md)?|\.claude\/settings\.local\.json|(?:CLAUDE|AGENTS|CODEBUDDY)\.local\.md|\.(?:augment|codebuddy|qoder)\/settings\.local\.json|\.devin\/(?:config|mcp_config)\.local\.json|\.idx\/dev\.local\.nix|\.kimi-code\/local\.toml|\.serena\/project\.local\.yml|\.qwen-session)$/;
// a folder of it (caches, plans, memory, logs, worktrees): reported once, with its file count
const DIR = /^((?:.*?\/)?(?:\.aider\.tags\.cache\.v\d+|\.specstory\/history|\.claude\/agent-memory-local|\.crush|\.goose|\.zcode|\.mimo-worktrees|\.mimocode\/(?:cache|wikis?)|\.opencode\/plans|\.qoder\/worktrees|\.qwen\/(?:pending-skills|skills\/(?:auto|learned)-skill-[^/]+)|\.serena\/cache|\.local\/(?:state\/replit|secondary_skills|skills)))\//;

export default {
  id: 'ai-tool-file',
  severity: 'P1',
  category: 'tool-files',
  since: '0.1.0',
  untracks: true, // --fix untracks the file and adds it to .gitignore
  what: 'A personal AI-tool file committed with the project: a chat history, a local settings file, a session log, or a folder of plans, memory or cache.',
  fix: 'Delete it and add it to .gitignore.',
  files: new RegExp(`${FILE.source}|${DIR.source}`),
  dotfiles: true,
  pathOnly: true,
  check(file, { files = [file] } = {}) {
    if (FILE.test(file.path)) return [{ at: null, snippet: file.path }];
    const dir = DIR.exec(file.path)[1], inside = files.filter((f) => f.path.startsWith(dir + '/'));
    if (inside[0] && inside[0] !== file) return []; // the folder's first file speaks for it
    return [{ at: null, snippet: `${dir}/ (${inside.length || 1} file${inside.length > 1 ? 's' : ''})`, untrack: dir + '/' }];
  },
};
