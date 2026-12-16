// Characters nobody can see, inside a file a coding agent reads as instructions: CLAUDE.md, AGENTS.md, .cursorrules,
// Cursor and Copilot rule files, SKILL.md, slash commands and subagents, hooks, MCP server configs. The agent reads
// them; the person reviewing the pull request doesn't. That is how a "rules file backdoor" hides an extra instruction,
// and how Trojan Source reorders what a line seems to say. Bidirectional controls and marks, Unicode tag characters,
// zero-width characters, fillers that render as nothing (Hangul fillers, the combining grapheme joiner), control
// characters (an escape sequence or a run of backspaces hides text when the file is shown in a terminal), the line
// and paragraph separators, and runs of variation selectors are reported. So is the same character written as a
// \u escape in a JSON or TOML file, since the agent reads the decoded string. A byte order mark at the start of a
// file, a zero-width joiner inside an emoji or between letters of a script that needs it (Persian, Hindi), a
// left-to-right or right-to-left mark next to Hebrew or Arabic text, and a soft hyphen inside a word are not.
// The character classes follow agent-config-audit's INJ-005 (Muhammad Basit Ali, MIT), watermarks-remover's mark
// classes (Guillaume Meyer, MIT) and ponytail-sec's skill-guard (Andy Pitcher, MIT), which also supplied the escape,
// control-character and command-file cases; see LICENSES/. In 3,476 instruction files across 194 AI-built
// repositories none had one, so a hit is worth reading closely.
import { MCP_FILES } from '../mcp.mjs';
import { inMojibake } from '../mojibake.mjs';

export const INSTRUCTIONS = /(?:^|\/)(?:(?:CLAUDE|AGENTS|GEMINI|QWEN|CODEBUDDY)(?:\.local|\.override)?\.md|\.cursorrules|\.windsurfrules|\.clinerules|\.roorules|SKILL\.md|copilot-instructions\.md|[^/]+\.(?:prompt|instructions|agent|chatmode)\.md|[^/]+\.mdc)$|(?:^|\/)\.(?:cursor|windsurf|clinerules|roo|kiro|claude|continue|amazonq|opencode|gemini|qwen|codex\/prompts|github\/instructions|github\/prompts)\/.+\.(?:md|mdc|txt)$|(?:^|\/)\.(?:gemini|qwen)\/commands\/.+\.toml$/;

// Hook configs and hook scripts: commands an agent runs on its own at a session start, a prompt or a tool call.
// Paths as each tool documents them (December 2026): Claude Code (.claude/settings.json, a plugin's
// .claude-plugin/plugin.json or hooks/hooks.json, which Codex and Copilot plugins use too), Codex (.codex/hooks.json,
// [hooks] in .codex/config.toml), Cursor (.cursor/hooks.json), GitHub Copilot (.github/hooks/*.json,
// .github/copilot/settings.json), Gemini CLI (.gemini/settings.json), Windsurf (.windsurf/hooks.json), Devin Local
// (.devin/hooks.v1.json), Qoder (.qoder/settings.json) and Kiro (.kiro/hooks/).
export const HOOKS = /(?:^|\/)(?:\.claude\/(?:settings(?:\.local)?\.json|hooks\/.+)|\.claude-plugin\/plugin\.json|hooks\/hooks\.json|\.codex\/(?:hooks\.json|config\.toml|hooks\/.+)|\.cursor\/(?:hooks\.json|hooks\/.+)|\.github\/hooks\/[^/]+\.json|\.github\/copilot\/settings\.json|\.gemini\/(?:settings\.json|hooks\/.+)|\.windsurf\/hooks\.json|\.devin\/hooks\.v1\.json|\.qoder\/(?:settings\.json|hooks\/.+)|\.kiro\/hooks\/.+)$/;

// A plugin's slash commands and subagents (commands/*.md or *.toml, agents/*.md). Those folder names are common, so
// a file there counts only when it has the shape an agent loads: Markdown front matter, or a TOML prompt.
export const PLUGIN_PARTS = /(?:^|\/)(?:commands|agents)\/[^/]+\.(?:md|toml)$/;
export const isPluginPart = (file) => PLUGIN_PARTS.test(file.path)
  && (file.path.endsWith('.toml') ? /^\s*prompt\s*=/m.test(file.text) : /^\ufeff?---[ \t]*\r?\n/.test(file.text));

const NAMES = {
  0x200b: 'zero width space', 0x200c: 'zero width non-joiner', 0x200d: 'zero width joiner', 0x2060: 'word joiner',
  0x180e: 'Mongolian vowel separator', 0xfeff: 'zero width no-break space', 0x202a: 'left-to-right embedding',
  0x202b: 'right-to-left embedding', 0x202c: 'pop directional formatting', 0x202d: 'left-to-right override',
  0x202e: 'right-to-left override', 0x2066: 'left-to-right isolate', 0x2067: 'right-to-left isolate',
  0x2068: 'first strong isolate', 0x2069: 'pop directional isolate', 0x200e: 'left-to-right mark',
  0x200f: 'right-to-left mark', 0x061c: 'Arabic letter mark', 0x00ad: 'soft hyphen', 0x034f: 'combining grapheme joiner',
  0x115f: 'Hangul choseong filler', 0x1160: 'Hangul jungseong filler', 0x3164: 'Hangul filler',
  0xffa0: 'halfwidth Hangul filler', 0x17b4: 'Khmer inherent vowel', 0x17b5: 'Khmer inherent vowel',
  0x2028: 'line separator', 0x2029: 'paragraph separator', 0x1b: 'escape (terminal control sequence)',
  0x08: 'backspace', 0x0d: 'carriage return without a line feed', 0x7f: 'delete', 0x85: 'next line',
};
const nameOf = (cp) => NAMES[cp] || (cp >= 0xe0000 && cp <= 0xe007f ? 'tag character'
  : cp >= 0xe0100 || (cp >= 0xfe00 && cp <= 0xfe0f) ? 'variation selector'
    : cp < 0x20 || (cp >= 0x7f && cp <= 0x9f) ? 'control character'
      : cp >= 0x2061 && cp <= 0x2064 ? 'invisible operator' : 'invisible character');
const hex = (cp) => `U+${cp.toString(16).toUpperCase().padStart(4, '0')}`;

// runs of the characters worth a look; joiners, marks, flag tags and soft hyphens are sorted out below
const ONE = String.raw`[\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u206f\u180e\ufeff\u061c\u00ad\u034f\u115f\u1160\u17b4\u17b5\u3164\uffa0\ufff9-\ufffb\u2028\u2029\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]|\r(?!\n)`;
const HIDDEN = new RegExp(String.raw`(?:${ONE})+|[\u{e0000}-\u{e007f}]+|[\u{e0100}-\u{e01ef}]{2,}|[\ufe00-\ufe0f]{2,}`, 'gu');
// written as an escape inside a JSON or TOML string, only the format characters count: an escaped control character
// (\u001b for a coloured status line) or line separator is how serializers write them, and shows in the diff anyway.
// An even run of backslashes before the escape makes it text.
const ESCAPE_HIDDEN = /^[\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u206f\u180e\ufeff\u061c\u{e0000}-\u{e007f}\u{e0100}-\u{e01ef}]$/u;
// a character past U+FFFF is written in JSON as a surrogate pair (\udb40\udc69 is U+E0069, a tag), read as one
const ESCAPED = /(?<!\\)((?:\\\\)*)\\(?:u([dD][89abAB][0-9a-fA-F]{2})\\u([dD][c-fC-F][0-9a-fA-F]{2})|u([0-9a-fA-F]{4})|U([0-9a-fA-F]{8}))/g;
const ASCII = /[\x20-\x7e\t\n\r]/;
const RTL = /[\u0590-\u08ff\ufb1d-\ufdff\ufe70-\ufefc]/;

function legitimate(text, m) {
  const s = m[0];
  // a C1 control left by mojibake (═ saved through Windows-1252 is â•\u0090): mojibake-text reports it
  if (/^[\x80-\x9f]+$/.test(s) && inMojibake(text, m.index, s.length)) return true;
  const before = text[m.index - 1] ?? '', after = text[m.index + s.length] ?? '';
  if (m.index === 0 && s === '\ufeff') return true; // a byte order mark
  // a joiner between two non-ASCII characters: an emoji sequence (👩‍💻) or a script that needs it
  if (/^[\u200c\u200d]$/.test(s) && before && after && !ASCII.test(before) && !ASCII.test(after)) return true;
  // a direction mark next to Hebrew or Arabic, where mixed text needs it
  if (/^[\u200e\u200f\u061c]+$/.test(s) && (RTL.test(before) || RTL.test(after))) return true;
  // a soft hyphen inside a word: a hyphenation hint (Silben\u00adtrennung)
  if (s === '\u00ad' && /\p{L}/u.test(before) && /\p{L}/u.test(after)) return true;
  // the tags of a subdivision flag (🏴 + tags + cancel tag): a region code (2 letters) and a subdivision (1 to 4
  // letters or digits), as in 🏴 g b e n g ⟨cancel⟩. Any other run of tags after a 🏴 is text a reader can't see
  // Only England, Scotland and Wales have emoji; any other run passes alone, but a row of them spelling text in
  // pieces (🏴 igno re 🏴 previ ous ...) is the same hidden message cut up to look like flags.
  if (/^[\u{e0061}-\u{e007a}]{2}[\u{e0030}-\u{e0039}\u{e0061}-\u{e007a}]{1,4}\u{e007f}$/u.test(s) && text.slice(Math.max(0, m.index - 2), m.index) === '\u{1f3f4}') {
    const code = [...s].slice(0, -1).map((c) => String.fromCharCode(c.codePointAt(0) - 0xe0000)).join('');
    const next = text.slice(m.index + s.length, m.index + s.length + 4), prev = text.slice(Math.max(0, m.index - 4), m.index - 2);
    const tagged = (t) => /[\u{e0020}-\u{e007f}]/u.test(t);
    return ['gbeng', 'gbsct', 'gbwls'].includes(code) || !(next.startsWith('\u{1f3f4}') && tagged(next.slice(2))) && !tagged(prev);
  }
  return false;
}

export default {
  id: 'hidden-instruction-char',
  severity: 'P1',
  category: 'agent',
  since: '0.6.0',
  what: 'An invisible character (zero-width, bidirectional control, Unicode tag, a filler or a control character that hides text in a terminal) in a file an agent reads as instructions: CLAUDE.md, AGENTS.md, .cursorrules, a Cursor or Copilot rule, SKILL.md, a slash command or subagent, a hook, an MCP config. The agent sees what it hides; a reviewer doesn\'t.',
  fix: 'Find out where it came from before deleting it: if someone added it on purpose, the text around it may be an injected instruction. Then remove it (most editors can show invisible characters).',
  files: new RegExp(`${INSTRUCTIONS.source}|${MCP_FILES.source}|${HOOKS.source}|${PLUGIN_PARTS.source}`, 'i'),
  dotfiles: true,
  check(file) {
    if (PLUGIN_PARTS.test(file.path) && !INSTRUCTIONS.test(file.path) && !isPluginPart(file)) return [];
    const out = [];
    if (/\.(?:json|toml)$/i.test(file.path)) {
      for (const m of file.text.matchAll(ESCAPED)) {
        const cp = m[2] ? 0x10000 + ((parseInt(m[2], 16) - 0xd800) << 10) + (parseInt(m[3], 16) - 0xdc00) : parseInt(m[4] || m[5], 16);
        const c = cp <= 0x10ffff ? String.fromCodePoint(cp) : '';
        if (!ESCAPE_HIDDEN.test(c)) continue;
        out.push({ at: m.index + m[1].length, snippet: `${hex(cp)} ${nameOf(cp)} written as an escape: ${m[0].slice(m[1].length)}` });
      }
    }
    for (const m of file.text.matchAll(HIDDEN)) {
      if (legitimate(file.text, m)) continue;
      const cps = [...m[0]].map((c) => c.codePointAt(0));
      const kinds = [...new Set(cps.map((cp) => `${hex(cp)} ${nameOf(cp)}`))].slice(0, 3).join(', ');
      const seen = (t) => t.replace(HIDDEN, '').replace(/\s+/g, ' ');
      const near = seen(file.text.slice(Math.max(0, m.index - 20), m.index)) + '⟦…⟧' + seen(file.text.slice(m.index + m[0].length, m.index + m[0].length + 20));
      // tag characters spell ASCII text one for one: show what they say
      const tags = cps.filter((cp) => cp >= 0xe0020 && cp < 0xe007f).map((cp) => String.fromCharCode(cp - 0xe0000)).join('');
      const what = tags ? `${cps.length} Unicode tag characters spelling "${tags.slice(0, 60)}"` : `${cps.length > 1 ? `${cps.length} characters: ` : ''}${kinds}`;
      out.push({ at: m.index, snippet: `${what} near "${near}"` });
    }
    return out;
  },
};
