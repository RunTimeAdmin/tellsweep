// An AGENTS.md that Claude Code never loads. By default Claude Code reads AGENTS.md only when there is no CLAUDE.md in
// the working folder or above it, so in a folder with both it reads CLAUDE.md alone, and the instructions Codex, Cursor
// and Copilot follow are missing from its sessions without a word
// (https://code.claude.com/docs/en/memory#when-claude-code-reads-agents-md, checked December 2026).
// Some teams keep two files on purpose, so this reports only a pair that says nothing about each other. Left alone:
//   a CLAUDE.md that names AGENTS.md, as an import, a link or a sentence (only the import loads it, but the other two
//     show that someone knew about the pair), or that imports a file which does
//   an AGENTS.md that sends its reader to CLAUDE.md, says it mirrors it, or says it's for agents other than Claude
//   an AGENTS.md with nearly the same lines as CLAUDE.md, or an empty one
//   either file as a symlink: tellsweep skips links, and Claude Code follows them
// An AGENTS.md in a subfolder under a root CLAUDE.md isn't loaded either; that isn't reported, because one missing
// import would become a finding in every folder.
// The idea is AsItIs's agents-md-shadowed rule (Katta041/asitis-agent-tools, MIT); no code is taken from it.
const AGENTS = /(?:^|\/)AGENTS\.md$/;
// kept as an example or generated for somebody else, not the instructions for this repository
const NOT_OURS = /(?:^|\/)(?:node_modules|vendor|templates?|examples?|fixtures?|__fixtures__|testdata|tests?|samples?)\//i;
const POINTS_TO_CLAUDE = /\b(?:see|read|refer to|follow|defer to|same as|identical to|derived from|generated from|copy of|mirrors?|(?:in )?sync with|details in|documented in|instructions in|live in)\b[^\n]{0,60}\bCLAUDE\.md/i;
const NOT_FOR_CLAUDE = /\bnon-Claude\b|\b(?:other than|except(?: for)?|besides|not for) Claude\b/i;
// a title that names the agents the file is for ("# Rules for Codex and Grok"), unless Claude is one of them
const OTHER_AGENT_TITLE = /^#{1,2} (?!.*\bClaude\b).*\bfor\b.*\b(?:Codex|Cursor|Copilot|Gemini|Grok|Windsurf|Devin|Jules|Aider)\b/im;
// an import: @path to a Markdown file, not in the middle of a word (an email address)
const IMPORT = /(?:^|[\s(])@([^\s`'")]+\.md)\b/g;
const MAX_HOPS = 4; // how deep Claude Code follows imports
const MOSTLY = 0.8; // the share of AGENTS.md's lines that CLAUDE.md also has, for the two to count as copies

const dirOf = (path) => (path.includes('/') ? path.slice(0, path.lastIndexOf('/')) : '');
/* a relative path read from a folder, or null when it leaves the scanned folder or starts at / or ~ */
function resolve(dir, rel) {
  if (/^[/~]/.test(rel)) return null;
  const out = dir ? dir.split('/') : [];
  for (const part of rel.split('/')) {
    if (part === '..') { if (!out.length) return null; out.pop(); } else if (part && part !== '.') out.push(part);
  }
  return out.join('/');
}
const linesOf = (text) => text.split('\n').map((l) => l.trim()).filter((l) => l.length > 3);

/* whether a file, or one it imports, names AGENTS.md; an import that can't be read counts, since it might */
function namesAgents(file, byPath, hops = 0) {
  if (/AGENTS\.md/i.test(file.text)) return true;
  for (const [, rel] of file.text.matchAll(IMPORT)) {
    const path = resolve(dirOf(file.path), rel), next = path && byPath.get(path);
    if (!next) return true;
    if (hops < MAX_HOPS && namesAgents(next, byPath, hops + 1)) return true;
  }
  return false;
}

export default {
  id: 'agents-md-unread',
  severity: 'P2',
  category: 'agent',
  since: '0.39.0',
  what: 'An AGENTS.md next to a CLAUDE.md that never mentions it. Claude Code reads AGENTS.md only when there is no CLAUDE.md, so by default it never loads these instructions.',
  fix: 'Put @AGENTS.md on a line of its own at the top of CLAUDE.md, so Claude Code loads both. If the two are separate on purpose, name AGENTS.md in CLAUDE.md and say so.',
  files: AGENTS,
  check(file, ctx = { files: [file] }) {
    if (NOT_OURS.test(file.path)) return [];
    const mine = linesOf(file.text);
    if (!mine.length || POINTS_TO_CLAUDE.test(file.text) || NOT_FOR_CLAUDE.test(file.text) || OTHER_AGENT_TITLE.test(file.text)) return [];
    const dir = dirOf(file.path), at = (name) => (dir ? `${dir}/${name}` : name);
    const beside = [at('CLAUDE.md'), at('.claude/CLAUDE.md')];
    const claude = ctx.files.filter((f) => beside.includes(f.path));
    if (!claude.length) return [];
    const byPath = new Map(ctx.files.map((f) => [f.path, f]));
    if (claude.some((f) => namesAgents(f, byPath))) return [];
    const theirs = new Set(claude.flatMap((f) => linesOf(f.text)));
    if (mine.filter((l) => theirs.has(l)).length / mine.length >= MOSTLY) return [];
    return [{ at: null, snippet: `${claude[0].path} doesn't mention this file, so Claude Code won't load it` }];
  },
};
