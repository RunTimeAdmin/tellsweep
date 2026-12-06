// Files an AI coding tool keeps for one person's session, committed by mistake. Project-wide instruction files
// such as CLAUDE.md, AGENTS.md or .cursorrules are left alone: teams commit those on purpose.
export default {
  id: 'ai-tool-file',
  severity: 'P1',
  what: 'A personal AI-tool file committed with the project: a chat history, a local settings file or a session log.',
  fix: 'Delete it and add it to .gitignore.',
  files: /(?:^|\/)(?:\.aider\.(?:chat|input|llm)\.history(?:\.md)?|\.claude\/settings\.local\.json|CLAUDE\.local\.md|\.specstory\/history\/[^/]+)$/,
  dotfiles: true,
  pathOnly: true,
  check: (file) => [{ at: null, snippet: file.path }],
};
